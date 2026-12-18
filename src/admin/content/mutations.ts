import { getWriteClient, type SanityClient } from "@/sanity/client";
import { getCurrentActor } from "../auth/actions";
import { authorizeActor, isAuthorizationError } from "../auth/guard";
import { recordAudit } from "../audit/record";
import { AuthorizationError } from "../rbac/engine";
import type { Scope } from "../rbac/roles";
import type { PermissionKey } from "../rbac/permissions";
import { PAGE_SECTIONS_STORED_QUERY } from "./queries";
import { buildScopeMeta, strArray } from "./scope";
import { actorCoversDoc, deriveWriteScope, type CoverOrg } from "./cover";
import { loadCoverOrg } from "./cover-org";
import { chapterFieldsLocked, lockedChapterFieldsIn } from "./chapter-locks";
import {
  ContentInputError,
  applyPageSections,
  assertSlug,
  effectiveCreateScope,
  normalizeScopeInput,
  parseModuleConfig,
  slugify,
  validateCreatePublication,
  validateFields,
  validatePublicationTransition,
  writeScopeRefs,
  type ModuleMutationConfig,
} from "./validate";
import type {
  ContentDocInput,
  ContentMutationResult,
  ContentScopeMeta,
  CreateContentInput,
  SetPageSectionsInput,
  SetPublicationInput,
  UpdateContentInput,
} from "./types";

/** Thrown for document-level failures that are not field-validation issues. */
class ContentMutationError extends Error {
  readonly reason: string;

  constructor(reason: string) {
    super(reason);
    this.name = "ContentMutationError";
    this.reason = reason;
  }
}

const CONTENT_MESSAGES: Record<string, string> = {
  auth_required: "Your session has expired. Please sign in again.",
  permission_not_granted: "You do not have permission to change this content.",
  scope_outside_role: "That item is outside your scope.",
  coverage_denied: "That item is outside your scope.",
  invalid_module: "Unknown content module.",
  invalid_input: "Check the details and try again.",
  content_not_found: "That item no longer exists.",
  slug_taken: "Another item already uses that web address.",
  no_write_client: "The content store is not configured for dashboard writes.",
  publication_unsupported: "Publication status is not managed for this item type.",
  chapter_field_locked:
    "Only an arm or super admin can change a chapter's web address, arm, display order or visibility.",
};

function messageFor(reason: string): string {
  return CONTENT_MESSAGES[reason] ?? "Something went wrong. Please try again.";
}

function isContentError(error: unknown): error is ContentInputError | ContentMutationError {
  return error instanceof ContentInputError || error instanceof ContentMutationError;
}

function authError(permission: PermissionKey): AuthorizationError {
  return new AuthorizationError("auth_required", {
    actorUserId: undefined,
    permission,
  });
}

/** Minimal session shape the failure handler needs (only records the user). */
type SessionLike = { user: { id: string } } | null;

async function failContent(
  session: SessionLike,
  config: ModuleMutationConfig,
  action: string,
  targetId: string | null,
  scope: Scope | null,
  error: unknown,
): Promise<ContentMutationResult> {
  // AuthorizationError is already audited by authorizeActor.
  if (isAuthorizationError(error)) return { ok: false, error: messageFor(error.reason) };
  if (isContentError(error)) {
    if (session) {
      await recordAudit({
        actorUserId: session.user.id,
        action,
        targetType: config.type,
        targetId,
        scope,
        outcome:
          error.reason === "coverage_denied" || error.reason === "chapter_field_locked"
            ? "denied"
            : "error",
        reason: error.reason,
      });
    }
    return { ok: false, error: messageFor(error.reason) };
  }
  console.error(`[admin:content] ${action} failed`, error);
  if (session) {
    await recordAudit({
      actorUserId: session.user.id,
      action,
      targetType: config.type,
      targetId,
      scope,
      outcome: "error",
      reason: "unexpected_error",
    });
  }
  return { ok: false, error: messageFor("unexpected_error") };
}

function requireClient(): SanityClient {
  const client = getWriteClient();
  if (!client) throw new ContentMutationError("no_write_client");
  return client;
}

function assertId(value: unknown): string {
  if (typeof value !== "string" || !value.trim() || value.length > 64) {
    throw new ContentMutationError("content_not_found");
  }
  return value.trim();
}

/** Internal data-integrity check — independent of who is asking. */
function assertUnitsConsistent(meta: ContentScopeMeta, org: CoverOrg, selfSlug?: string): void {
  if (meta.regions.length > 0 && meta.arm !== "global") {
    throw new ContentInputError("invalid_input");
  }
  if (meta.regions.some((slug) => !org.regionSlugs.has(slug))) {
    throw new ContentInputError("invalid_input");
  }
  if (meta.zones.some((slug) => org.zoneArms.get(slug) !== meta.arm)) {
    throw new ContentInputError("invalid_input");
  }
  if (meta.chapters.some((slug) => slug !== selfSlug && org.chapterArms.get(slug) !== meta.arm)) {
    throw new ContentInputError("invalid_input");
  }
}

interface LoadedDoc {
  id: string;
  slug: string | null;
  meta: ContentScopeMeta;
  publication: string | null;
  publishAt: string | null;
}

const DOC_QUERY = `*[_type == $type && _id == $id][0]{
  _id,
  "slug": slug.current,
  arm,
  publication,
  publishAt,
  "regions": coalesce(regions[]->slug.current, region->slug.current),
  "zones": coalesce(zones[]->slug.current, zone->slug.current),
  "chapters": coalesce(chapters[]->slug.current, memberOfChapter->slug.current)
}`;

async function loadDoc(
  client: SanityClient,
  config: ModuleMutationConfig,
  rawId: unknown,
): Promise<LoadedDoc> {
  const id = assertId(rawId);
  const doc = await client.fetch<{
    _id?: unknown;
    slug?: unknown;
    arm?: unknown;
    publication?: unknown;
    publishAt?: unknown;
    regions?: unknown;
    zones?: unknown;
    chapters?: unknown;
  } | null>(DOC_QUERY, { type: config.type, id });
  if (!doc || typeof doc._id !== "string") {
    throw new ContentMutationError("content_not_found");
  }
  const slug = typeof doc.slug === "string" && doc.slug ? doc.slug : null;
  const meta = buildScopeMeta({
    arm: doc.arm,
    regions: doc.regions,
    zones: doc.zones,
    chapters: doc.chapters,
  });
  if (config.selfUnit) {
    // A chapter or region document is itself the unit it is scoped to.
    if (config.type === "region") {
      meta.arm = "global";
      meta.regions = slug ? [slug] : [];
    } else {
      meta.chapters = slug ? [slug] : [];
    }
  }
  return {
    id: doc._id,
    slug,
    meta,
    publication: typeof doc.publication === "string" ? doc.publication : null,
    publishAt: typeof doc.publishAt === "string" ? doc.publishAt : null,
  };
}

async function resolveUnitRefs(
  client: SanityClient,
  type: "chapter" | "zone" | "region",
  slugs: string[],
): Promise<Map<string, string>> {
  const refs = new Map<string, string>();
  if (slugs.length === 0) return refs;
  const rows = await client.fetch<{ _id: unknown; slug: unknown }[]>(
    `*[_type == $type && slug.current in $slugs]{ _id, "slug": slug.current }`,
    { type, slugs },
  );
  for (const row of rows) {
    if (typeof row._id === "string" && typeof row.slug === "string") {
      refs.set(row.slug, row._id);
    }
  }
  for (const slug of slugs) {
    if (!refs.has(slug)) throw new ContentInputError("invalid_input");
  }
  return refs;
}

function toRef(id: string): { _type: "reference"; _ref: string } {
  return { _type: "reference", _ref: id };
}

/** Display name of a chapter, used to auto-fill a person's chapter text. */
async function resolveChapterDisplayName(
  client: SanityClient,
  slug: string,
): Promise<string | null> {
  const name = await client.fetch<unknown>(
    `*[_type == "chapter" && slug.current == $slug][0].name`,
    { slug },
  );
  return typeof name === "string" && name.trim() ? name.trim() : null;
}

async function slugTaken(
  client: SanityClient,
  type: string,
  slug: string,
  excludeId: string | null,
): Promise<boolean> {
  const count = await client.fetch<number>(
    `count(*[_type == $type && slug.current == $slug && !(_id in path("drafts.**")) && _id != $excludeId])`,
    { type, slug, excludeId: excludeId ?? "" },
  );
  return count > 0;
}

function normalizePublicationUnsupported(config: ModuleMutationConfig, publication: unknown): void {
  if (
    !config.publication &&
    publication !== undefined &&
    publication !== null &&
    publication !== ""
  ) {
    throw new ContentMutationError("publication_unsupported");
  }
}

export async function createContent(input: CreateContentInput): Promise<ContentMutationResult> {
  const config = parseModuleConfig(input?.module);
  if (!config) return { ok: false, error: messageFor("invalid_module") };
  const action = `${config.auditPrefix}.create`;
  let session: SessionLike = null;
  let scope: Scope | null = null;

  try {
    session = await getCurrentActor();
    if (!session) throw authError(config.writePermission);

    normalizePublicationUnsupported(config, input?.publication);
    const fields = validateFields(config, input?.fields, { partial: false });
    const scopeInput = normalizeScopeInput(input?.scope);
    const publication = config.publication ? validateCreatePublication(input?.publication) : null;

    const rawTitle = fields[config.titleField];
    const title = typeof rawTitle === "string" ? rawTitle.trim() : "";
    if (!title) throw new ContentInputError("invalid_input");
    const slug =
      typeof fields["slug"] === "string" && fields["slug"]
        ? assertSlug(fields["slug"])
        : slugify(title);
    if (!slug) throw new ContentInputError("invalid_input");

    let meta = effectiveCreateScope(scopeInput, fields);
    const selfUnit = config.selfUnit === true;
    const selfSlug = selfUnit ? slug : undefined;
    if (config.type === "chapter") {
      // A chapter is its own unit; client-supplied unit tags are dropped.
      meta = { ...meta, regions: [], zones: [], chapters: [slug] };
    } else if (config.type === "region") {
      // Regions carry no arm field and no unit refs — they are Global Network.
      meta = { ...meta, arm: "global", regions: [slug], zones: [], chapters: [] };
    }

    const client = requireClient();
    const org = await loadCoverOrg();
    if (!selfUnit) assertUnitsConsistent(meta, org);

    // Self-unit documents never store unit refs (the document is its own unit),
    // and a new one cannot be resolved before it exists.
    let chapterRefs = new Map<string, string>();
    let zoneRefs = new Map<string, string>();
    let regionRefs = new Map<string, string>();
    if (!selfUnit) {
      chapterRefs = await resolveUnitRefs(client, "chapter", meta.chapters);
      zoneRefs = await resolveUnitRefs(client, "zone", meta.zones);
      regionRefs = await resolveUnitRefs(client, "region", meta.regions);
    }

    scope = deriveWriteScope(meta);
    const authorized = await authorizeActor(config.writePermission, scope);
    session = authorized;

    if (!actorCoversDoc(authorized.actor, meta, org, selfSlug)) {
      throw new ContentMutationError("coverage_denied");
    }
    if (await slugTaken(client, config.type, slug, null)) {
      throw new ContentMutationError("slug_taken");
    }

    const payload = { _type: config.type, ...fields } as {
      _type: string;
    } & Record<string, unknown>;
    delete payload["regions"];
    delete payload["zones"];
    delete payload["chapters"];
    payload["slug"] = { _type: "slug", current: slug };
    if (config.allowed.includes("arm")) payload["arm"] = meta.arm;
    if (!selfUnit) {
      writeScopeRefs(
        payload,
        config,
        meta,
        { chapters: chapterRefs, zones: zoneRefs, regions: regionRefs },
        {
          regions: true,
          zones: true,
          chapters: true,
        },
      );
    }
    if (config.singleRefs?.chapter && meta.chapters.length > 0) {
      const chapterSlug = meta.chapters[0] as string;
      const supplied =
        typeof fields["chapter"] === "string" && fields["chapter"].trim()
          ? fields["chapter"].trim()
          : "";
      if (!supplied) {
        const name = await resolveChapterDisplayName(client, chapterSlug);
        if (name) payload["chapter"] = name;
      }
    }
    if (config.publication) {
      payload["publication"] = publication;
      payload["publishAt"] = null;
    }

    const created = await client.create(payload);
    const id = typeof created._id === "string" ? created._id : "";

    await recordAudit({
      actorUserId: authorized.user.id,
      action,
      targetType: config.type,
      targetId: id || null,
      scope,
      outcome: "success",
    });
    return { ok: true, id };
  } catch (error) {
    return failContent(session, config, action, null, scope, error);
  }
}

export async function updateContent(input: UpdateContentInput): Promise<ContentMutationResult> {
  const config = parseModuleConfig(input?.module);
  if (!config) return { ok: false, error: messageFor("invalid_module") };
  const action = `${config.auditPrefix}.update`;
  let session: SessionLike = null;
  let scope: Scope | null = null;
  let targetId: string | null = null;

  try {
    session = await getCurrentActor();
    if (!session) throw authError(config.writePermission);

    const client = requireClient();
    const current = await loadDoc(client, config, input?.id);
    targetId = current.id;

    const fields = validateFields(config, input?.fields, { partial: true });
    const scopeKeys = ["arm", "regions", "zones", "chapters"];
    const touchesScope = scopeKeys.some((key) => key in fields);

    let meta = current.meta;
    const selfUnit = config.selfUnit === true;
    const selfSlug =
      config.type === "chapter" || config.type === "region"
        ? typeof fields["slug"] === "string" && fields["slug"]
          ? fields["slug"]
          : (current.slug ?? undefined)
        : undefined;
    if (config.type === "chapter") {
      meta = { ...meta, regions: [], zones: [], chapters: selfSlug ? [selfSlug] : [] };
      if ("arm" in fields) {
        const armValue = fields["arm"];
        meta = { ...meta, arm: typeof armValue === "string" ? armValue : null };
      }
    } else if (config.type === "region") {
      // A region stays Global Network and scoped to itself, whatever is sent.
      meta = {
        ...meta,
        arm: "global",
        regions: selfSlug ? [selfSlug] : [],
        zones: [],
        chapters: [],
      };
    } else if (touchesScope) {
      meta = {
        arm: "arm" in fields ? ((fields["arm"] as string | null) ?? null) : current.meta.arm,
        regions: "regions" in fields ? strArray(fields["regions"]) : current.meta.regions,
        zones: "zones" in fields ? strArray(fields["zones"]) : current.meta.zones,
        chapters: "chapters" in fields ? strArray(fields["chapters"]) : current.meta.chapters,
      };
    }

    const org = await loadCoverOrg();
    if (!selfUnit && touchesScope) assertUnitsConsistent(meta, org);

    let chapterRefs = new Map<string, string>();
    let zoneRefs = new Map<string, string>();
    let regionRefs = new Map<string, string>();
    if (!selfUnit && touchesScope) {
      if ("chapters" in fields)
        chapterRefs = await resolveUnitRefs(client, "chapter", meta.chapters);
      if ("zones" in fields) zoneRefs = await resolveUnitRefs(client, "zone", meta.zones);
      if ("regions" in fields) regionRefs = await resolveUnitRefs(client, "region", meta.regions);
    }

    scope = deriveWriteScope(meta);
    const authorized = await authorizeActor(config.writePermission, scope);
    session = authorized;

    // Coverage is checked against BOTH the document's existing targeting and
    // the new one. Checking only the new scope would let a chapter admin
    // retag another chapter's document with their own chapter in the same
    // request and pass authorization against the forged scope.
    if (!actorCoversDoc(authorized.actor, current.meta, org, current.slug ?? undefined)) {
      throw new ContentMutationError("coverage_denied");
    }
    if (!actorCoversDoc(authorized.actor, meta, org, selfSlug)) {
      throw new ContentMutationError("coverage_denied");
    }
    // A chapter admin edits their page, not the chapter's place in the
    // organisation: slug, arm, order and visibility need an arm-wide grant.
    if (
      config.type === "chapter" &&
      lockedChapterFieldsIn(fields).length > 0 &&
      chapterFieldsLocked(
        authorized.actor.roles.map((pair) => ({ role: pair.roleKey, scope: pair.scope })),
        current.meta.arm,
      )
    ) {
      throw new ContentMutationError("chapter_field_locked");
    }

    const set: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(fields)) {
      if (key === "slug") {
        const nextSlug = value as string;
        if (
          nextSlug !== current.slug &&
          (await slugTaken(client, config.type, nextSlug, current.id))
        ) {
          throw new ContentMutationError("slug_taken");
        }
        set["slug"] = { _type: "slug", current: nextSlug };
        continue;
      }
      if (key === "arm") {
        set["arm"] = meta.arm;
        continue;
      }
      if (key === "regions" || key === "zones" || key === "chapters") {
        writeScopeRefs(
          set,
          config,
          meta,
          { chapters: chapterRefs, zones: zoneRefs, regions: regionRefs },
          {
            regions: key === "regions",
            zones: key === "zones",
            chapters: key === "chapters",
          },
        );
        continue;
      }
      set[key] = value;
    }
    if (config.singleRefs?.chapter && "chapters" in fields && meta.chapters.length > 0) {
      if (!("chapter" in fields)) {
        const name = await resolveChapterDisplayName(client, meta.chapters[0] as string);
        if (name) set["chapter"] = name;
      }
    }
    if (Object.keys(set).length === 0) {
      return { ok: true, id: current.id };
    }

    await client.patch(current.id, { set }).commit();

    await recordAudit({
      actorUserId: authorized.user.id,
      action,
      targetType: config.type,
      targetId: current.id,
      scope,
      outcome: "success",
    });
    return { ok: true, id: current.id };
  } catch (error) {
    return failContent(session, config, action, targetId, scope, error);
  }
}

export async function deleteContent(input: ContentDocInput): Promise<ContentMutationResult> {
  const config = parseModuleConfig(input?.module);
  if (!config) return { ok: false, error: messageFor("invalid_module") };
  const action = `${config.auditPrefix}.delete`;
  let session: SessionLike = null;
  let scope: Scope | null = null;
  let targetId: string | null = null;

  try {
    session = await getCurrentActor();
    if (!session) throw authError(config.deletePermission);

    const client = requireClient();
    const current = await loadDoc(client, config, input?.id);
    targetId = current.id;

    scope = deriveWriteScope(current.meta);
    const authorized = await authorizeActor(config.deletePermission, scope);
    session = authorized;

    const org = await loadCoverOrg();
    const selfSlug = config.selfUnit ? (current.slug ?? undefined) : undefined;
    if (!actorCoversDoc(authorized.actor, current.meta, org, selfSlug)) {
      throw new ContentMutationError("coverage_denied");
    }

    await client.delete(current.id);

    await recordAudit({
      actorUserId: authorized.user.id,
      action,
      targetType: config.type,
      targetId: current.id,
      scope,
      outcome: "success",
    });
    return { ok: true, id: current.id };
  } catch (error) {
    return failContent(session, config, action, targetId, scope, error);
  }
}

/** Distinct verbs per publication transition, so the audit trail reads clearly. */
const PUBLICATION_VERBS: Record<string, string> = {
  published: "publish",
  scheduled: "schedule",
  draft: "unpublish",
  archived: "archive",
};

export async function setPublicationStatus(
  input: SetPublicationInput,
): Promise<ContentMutationResult> {
  const config = parseModuleConfig(input?.module);
  if (!config) return { ok: false, error: messageFor("invalid_module") };
  let action = `${config.auditPrefix}.update`;
  let session: SessionLike = null;
  let scope: Scope | null = null;
  let targetId: string | null = null;

  try {
    session = await getCurrentActor();
    if (!session) throw authError(config.writePermission);
    if (!config.publication) throw new ContentMutationError("publication_unsupported");

    const transition = validatePublicationTransition(input?.publication, input?.publishAt);
    const verb = PUBLICATION_VERBS[transition.publication] ?? "update";
    action = `${config.auditPrefix}.${verb}`;

    const client = requireClient();
    const current = await loadDoc(client, config, input?.id);
    targetId = current.id;

    scope = deriveWriteScope(current.meta);
    const authorized = await authorizeActor(config.writePermission, scope);
    session = authorized;

    const org = await loadCoverOrg();
    const selfSlug = config.selfUnit ? (current.slug ?? undefined) : undefined;
    if (!actorCoversDoc(authorized.actor, current.meta, org, selfSlug)) {
      throw new ContentMutationError("coverage_denied");
    }

    await client
      .patch(current.id, {
        set: { publication: transition.publication, publishAt: transition.publishAt },
      })
      .commit();

    const from = current.publication ?? "draft";
    await recordAudit({
      actorUserId: authorized.user.id,
      action,
      targetType: config.type,
      targetId: current.id,
      scope,
      outcome: "success",
      reason: `publication:${from}->${transition.publication}`,
    });
    return { ok: true, id: current.id };
  } catch (error) {
    return failContent(session, config, action, targetId, scope, error);
  }
}

/**
 * Record-only "send" stub for newsletters: flips `lastSentAt` on the
 * prescription and writes a `publication.send` audit entry. No email is
 * dispatched — real delivery lands with the newsletter provider integration.
 */
export async function sendPublication(input: ContentDocInput): Promise<ContentMutationResult> {
  const config = parseModuleConfig("publications");
  if (!config) return { ok: false, error: messageFor("invalid_module") };
  const action = "publication.send";
  let session: SessionLike = null;
  let scope: Scope | null = null;
  let targetId: string | null = null;

  try {
    session = await getCurrentActor();
    if (!session) throw authError(config.writePermission);

    const client = requireClient();
    const current = await loadDoc(client, config, input?.id);
    targetId = current.id;

    scope = deriveWriteScope(current.meta);
    const authorized = await authorizeActor(config.writePermission, scope);
    session = authorized;

    const org = await loadCoverOrg();
    const selfSlug = config.selfUnit ? (current.slug ?? undefined) : undefined;
    if (!actorCoversDoc(authorized.actor, current.meta, org, selfSlug)) {
      throw new ContentMutationError("coverage_denied");
    }

    const sentAt = new Date().toISOString();
    await client.patch(current.id, { set: { lastSentAt: sentAt } }).commit();

    await recordAudit({
      actorUserId: authorized.user.id,
      action,
      targetType: config.type,
      targetId: current.id,
      scope,
      outcome: "success",
      reason: "stub:record-only",
    });
    return { ok: true, id: current.id };
  } catch (error) {
    return failContent(session, config, action, targetId, scope, error);
  }
}

/**
 * Reorders and shows/hides the sections of one page. The section set itself is
 * fixed: every stored `_key` must come back exactly once, so the dashboard can
 * neither invent a section nor drop one, and each section's content is copied
 * from the stored document instead of being taken from the client.
 */
export async function setPageSections(input: SetPageSectionsInput): Promise<ContentMutationResult> {
  const config = parseModuleConfig("pages");
  if (!config) return { ok: false, error: messageFor("invalid_module") };
  const action = `${config.auditPrefix}.update`;
  let session: SessionLike = null;
  let scope: Scope | null = null;
  let targetId: string | null = null;

  try {
    session = await getCurrentActor();
    if (!session) throw authError(config.writePermission);

    const client = requireClient();
    const current = await loadDoc(client, config, input?.id);
    targetId = current.id;

    scope = deriveWriteScope(current.meta);
    const authorized = await authorizeActor(config.writePermission, scope);
    session = authorized;

    const org = await loadCoverOrg();
    const selfSlug = config.selfUnit ? (current.slug ?? undefined) : undefined;
    if (!actorCoversDoc(authorized.actor, current.meta, org, selfSlug)) {
      throw new ContentMutationError("coverage_denied");
    }

    const stored = await client.fetch<unknown>(PAGE_SECTIONS_STORED_QUERY, {
      type: config.type,
      id: current.id,
    });
    const order = applyPageSections(stored, input?.sections);
    if (order.changed) {
      await client.patch(current.id, { set: { sections: order.sections } }).commit();
    }

    await recordAudit({
      actorUserId: authorized.user.id,
      action,
      targetType: config.type,
      targetId: current.id,
      scope,
      outcome: "success",
      reason: order.changed ? "sections:order" : "sections:unchanged",
    });
    return { ok: true, id: current.id };
  } catch (error) {
    return failContent(session, config, action, targetId, scope, error);
  }
}

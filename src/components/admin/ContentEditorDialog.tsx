"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";

import { toast } from "sonner";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";

import { armLabel } from "@/admin/content/mappers";
import {
  FORM_DEFAULTS,
  compactRows,
  flattenPortableText,
  formFieldsFor,
  isBlankObject,
  isoToLocalInput,
  jsonToObject,
  jsonToRows,
  localInputToIso,
  objectToJson,
  rowsToJson,
  tagsToText,
  textToBlocks,
  textToTags,
  type FormField,
  type FormFieldColumn,
  type ScopeUnitOption,
} from "@/admin/content/forms";
import { MODULE_MUTATIONS, assertSlug } from "@/admin/content/validate";
import {
  blocksToPortable,
  parseBlocksJson,
  portableToBlocks,
  serializeBlocks,
} from "@/admin/content/blocks";
import type { ContentItem, ContentModuleKey } from "@/admin/content/types";
import {
  useContentDoc,
  useContentScopeOptions,
  useCreateContent,
  useUpdateContent,
} from "./admin-content";
import { CHAPTER_LOCKED_FIELDS, chapterFieldsLocked } from "@/admin/content/chapter-locks";
import { useAdminSession } from "./admin-session";
import { UnitMultiSelect } from "./UnitMultiSelect";
import { MediaField } from "./MediaField";
import { BlocksField } from "./BlocksField";

export interface ContentEditorDialogProps {
  module: ContentModuleKey;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** null → create mode. */
  item: ContentItem | null;
  noun?: string;
}

type Values = Record<string, string>;
type Flags = Record<string, boolean>;
type UnitKey = "regions" | "zones" | "chapters";
/** Preview metadata for attached assets — the form itself stores bare ids. */
type Previews = Record<string, { url: string | null; name: string | null }>;

/**
 * Gallery rows round-trip through the string values as JSON, like `list`
 * fields. `url` only carries the preview between load and re-upload — the
 * submit paths strip it, since the server accepts image/alt/caption only.
 */
const GALLERY_COLUMNS: FormFieldColumn[] = [
  { name: "image", label: "Photo" },
  { name: "alt", label: "Alt text" },
  { name: "caption", label: "Caption" },
  { name: "url", label: "Preview URL" },
];
const MAX_GALLERY_ROWS = 30;
const NO_UNIT = "__none";

function gallerySubmitRows(json: string): Array<{ image: string; alt: string; caption: string }> {
  return jsonToRows(GALLERY_COLUMNS, json)
    .filter((row) => (row["image"] ?? "").trim() !== "")
    .map((row) => ({
      image: (row["image"] ?? "").trim(),
      alt: (row["alt"] ?? "").trim(),
      caption: (row["caption"] ?? "").trim(),
    }));
}

interface ScopeState {
  arm: string;
  regions: string[];
  zones: string[];
  chapters: string[];
}

interface Snapshot {
  values: Values;
  flags: Flags;
  scope: ScopeState;
}

function sameSet(a: string[], b: string[]): boolean {
  if (a.length !== b.length) return false;
  const left = [...a].sort().join("\n");
  const right = [...b].sort().join("\n");
  return left === right;
}

export function ContentEditorDialog({
  module,
  open,
  onOpenChange,
  item,
  noun = "item",
}: ContentEditorDialogProps) {
  const isCreate = item === null;
  const sessionQuery = useAdminSession();
  // Chapter admins edit their page but not the chapter's slug, arm, order or
  // visibility — the server refuses those too (see chapter-locks.ts).
  const chapterLocked =
    module === "chapters" &&
    !isCreate &&
    chapterFieldsLocked(
      (sessionQuery.data?.roles ?? []).map((entry) => ({ role: entry.key, scope: entry.scope })),
      item?.arm ?? null,
    );
  const fields = useMemo(() => {
    const all = formFieldsFor(module);
    if (!chapterLocked) return all;
    const locked = new Set<string>(CHAPTER_LOCKED_FIELDS);
    return all.filter((field) => !locked.has(field.name));
  }, [module, chapterLocked]);
  const config = MODULE_MUTATIONS[module];
  const supportsPublication = config.publication;
  // Self-unit types (chapters, regions) scope themselves, so only chapters —
  // which pick an arm — get a scope editor.
  const showsScope = (!config.selfUnit || config.allowed.includes("arm")) && !chapterLocked;

  const docQuery = useContentDoc(module, item?.id ?? null, open && !isCreate);
  const optionsQuery = useContentScopeOptions(open);
  const createMutation = useCreateContent(module);
  const updateMutation = useUpdateContent(module);
  const busy = createMutation.isPending || updateMutation.isPending;

  const [values, setValues] = useState<Values>({});
  const [flags, setFlags] = useState<Flags>({});
  const [previews, setPreviews] = useState<Previews>({});
  const [scope, setScope] = useState<ScopeState>({
    arm: "global",
    regions: [],
    zones: [],
    chapters: [],
  });
  const [publication, setPublication] = useState("draft");
  const [initial, setInitial] = useState<Snapshot | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const scopeOptions = optionsQuery.data;
  const optionsLoaded = scopeOptions?.ok === true;

  // Blank form for create.
  useEffect(() => {
    if (!open || !isCreate) return;
    const nextValues: Values = {};
    const nextFlags: Flags = {};
    for (const field of fields) {
      if (field.kind === "boolean") {
        nextFlags[field.name] = FORM_DEFAULTS[field.name] === true;
      } else if (field.kind === "object") {
        nextValues[field.name] = objectToJson(field.columns ?? [], null);
      } else if (field.kind === "list") {
        nextValues[field.name] = rowsToJson(field.columns ?? [], null);
      } else if (field.kind === "gallery") {
        nextValues[field.name] = rowsToJson(GALLERY_COLUMNS, null);
      } else {
        const fallback = FORM_DEFAULTS[field.name];
        const candidate = typeof fallback === "string" ? fallback : "";
        const options = field.options?.map((option) => option.value) ?? [];
        // A default that is not a valid option for this module falls back to the first one.
        nextValues[field.name] =
          options.length > 0 && !options.includes(candidate) ? (options[0] ?? "") : candidate;
      }
    }
    setValues(nextValues);
    setFlags(nextFlags);
    setPreviews({});
    setScope({ arm: "global", regions: [], zones: [], chapters: [] });
    setPublication("draft");
    setInitial(null);
    setFormError(null);
  }, [open, isCreate, fields]);

  // Populate edit mode once the document for the current item arrives.
  useEffect(() => {
    if (!open || isCreate) return;
    const data = docQuery.data;
    if (!data?.ok || data.id !== item?.id) return;
    const nextValues: Values = {};
    const nextFlags: Flags = {};
    for (const field of fields) {
      const raw = data.fields[field.name];
      if (field.kind === "boolean") {
        // An unset flag falls back to its schema default rather than "off".
        nextFlags[field.name] =
          raw === undefined ? FORM_DEFAULTS[field.name] === true : raw === true;
      } else if (field.kind === "datetime") {
        nextValues[field.name] = isoToLocalInput(raw);
      } else if (field.kind === "rich") {
        nextValues[field.name] = flattenPortableText(raw);
      } else if (field.kind === "blocks") {
        nextValues[field.name] = serializeBlocks(portableToBlocks(raw));
      } else if (field.kind === "tags") {
        nextValues[field.name] = tagsToText(raw);
      } else if (field.kind === "number") {
        nextValues[field.name] = raw === null || raw === undefined || raw === "" ? "" : String(raw);
      } else if (field.kind === "object") {
        nextValues[field.name] = objectToJson(field.columns ?? [], raw);
      } else if (field.kind === "list") {
        nextValues[field.name] = rowsToJson(field.columns ?? [], raw);
      } else if (field.kind === "gallery") {
        nextValues[field.name] = rowsToJson(GALLERY_COLUMNS, raw);
      } else {
        nextValues[field.name] = typeof raw === "string" ? raw : "";
      }
    }
    const nextScope: ScopeState = {
      arm: data.scope.arm ?? "global",
      regions: [...data.scope.regions],
      zones: [...data.scope.zones],
      chapters: [...data.scope.chapters],
    };
    const nextPreviews: Previews = {};
    for (const [key, asset] of Object.entries(data.assets ?? {})) {
      nextPreviews[key] = { url: asset.url, name: asset.name };
    }
    setValues(nextValues);
    setFlags(nextFlags);
    setPreviews(nextPreviews);
    setScope(nextScope);
    setInitial({ values: nextValues, flags: nextFlags, scope: nextScope });
    setFormError(null);
  }, [open, isCreate, docQuery.data, item?.id, fields]);

  // Create: default to the first arm the actor may assign.
  useEffect(() => {
    if (!open || !isCreate || !scopeOptions?.ok) return;
    setScope((prev) => {
      if (scopeOptions.arms.includes(prev.arm)) return prev;
      return {
        arm: scopeOptions.arms[0] ?? "global",
        regions: [],
        zones: [],
        chapters: [],
      };
    });
  }, [open, isCreate, scopeOptions]);

  // Create: preselect when the actor can only tag a single chapter.
  useEffect(() => {
    if (!open || !isCreate || !scopeOptions?.ok) return;
    setScope((prev) => {
      if (prev.chapters.length > 0) return prev;
      const candidates = scopeOptions.chapters.filter((entry) => (entry.arm ?? "") === prev.arm);
      if (candidates.length !== 1 || !candidates[0]) return prev;
      return { ...prev, chapters: [candidates[0].slug] };
    });
  }, [open, isCreate, scopeOptions]);

  const assignableRegions = useMemo(
    () => (scopeOptions?.ok && scope.arm === "global" ? scopeOptions.regions : []),
    [scopeOptions, scope.arm],
  );
  const assignableZones = useMemo(
    () =>
      scopeOptions?.ok && scope.arm !== "global"
        ? scopeOptions.zones.filter((entry) => (entry.arm ?? "") === scope.arm)
        : [],
    [scopeOptions, scope.arm],
  );
  const assignableChapters = useMemo(
    () =>
      scopeOptions?.ok
        ? scopeOptions.chapters.filter((entry) => (entry.arm ?? "") === scope.arm)
        : [],
    [scopeOptions, scope.arm],
  );

  function changeArm(next: string) {
    setScope((prev) => {
      if (next === prev.arm) return prev;
      if (!scopeOptions?.ok) return { ...prev, arm: next, regions: [], zones: [], chapters: [] };
      const chapterArms = new Map(
        scopeOptions.chapters.map((entry) => [entry.slug, entry.arm ?? ""]),
      );
      const zoneArms = new Map(scopeOptions.zones.map((entry) => [entry.slug, entry.arm ?? ""]));
      return {
        arm: next,
        regions: next === "global" ? prev.regions : [],
        zones:
          next === "global" ? [] : prev.zones.filter((slug) => (zoneArms.get(slug) ?? "") === next),
        chapters: prev.chapters.filter((slug) => (chapterArms.get(slug) ?? "") === next),
      };
    });
  }

  function changeUnits(key: UnitKey, next: string[]) {
    setScope((prev) => ({ ...prev, [key]: next }));
  }

  function validateForm(): string | null {
    for (const field of fields) {
      const raw = (values[field.name] ?? "").trim();
      if (field.required) {
        if (field.kind === "boolean") {
          if (flags[field.name] !== true) return `${field.label} must be enabled.`;
          continue;
        }
        if (!raw) return `${field.label} is required.`;
      }
      if (!raw) continue;
      if (field.kind === "datetime" && !localInputToIso(raw)) {
        return `${field.label} is not a valid date and time.`;
      }
      if (field.kind === "number" && Number.isNaN(Number(raw))) {
        return `${field.label} must be a number.`;
      }
      if (
        field.kind === "object" ||
        field.kind === "list" ||
        field.kind === "gallery" ||
        field.kind === "blocks"
      ) {
        let parsed: unknown = null;
        try {
          parsed = JSON.parse(raw);
        } catch {
          parsed = null;
        }
        const shapeOk =
          field.kind === "object"
            ? typeof parsed === "object" && parsed !== null && !Array.isArray(parsed)
            : Array.isArray(parsed);
        if (!shapeOk) return `${field.label} could not be read. Close the editor and try again.`;
      }
    }
    const slug = (values["slug"] ?? "").trim();
    if (slug) {
      try {
        assertSlug(slug);
      } catch {
        return "The slug may only contain lowercase letters, numbers and dashes.";
      }
    }
    return null;
  }

  function buildCreateFields(): Record<string, unknown> {
    const out: Record<string, unknown> = {};
    for (const field of fields) {
      if (field.kind === "note") continue;
      const raw = (values[field.name] ?? "").trim();
      switch (field.kind) {
        case "boolean":
          out[field.name] = flags[field.name] === true;
          break;
        case "number":
          if (raw !== "") out[field.name] = Number(raw);
          break;
        case "rich": {
          const blocks = textToBlocks(raw);
          if (blocks.length > 0) out[field.name] = blocks;
          break;
        }
        case "blocks": {
          const blocks = blocksToPortable(parseBlocksJson(raw));
          if (blocks.length > 0) out[field.name] = blocks;
          break;
        }
        case "object": {
          const value = jsonToObject(field.columns ?? [], raw);
          if (!isBlankObject(value)) out[field.name] = value;
          break;
        }
        case "list": {
          const rows = compactRows(jsonToRows(field.columns ?? [], raw));
          if (rows.length > 0) out[field.name] = rows;
          break;
        }
        case "gallery": {
          const rows = gallerySubmitRows(raw);
          if (rows.length > 0) out[field.name] = rows;
          break;
        }
        case "tags": {
          const tags = textToTags(raw);
          if (tags.length > 0) out[field.name] = tags;
          break;
        }
        case "datetime": {
          const iso = localInputToIso(raw);
          if (iso) out[field.name] = iso;
          break;
        }
        default:
          if (raw !== "") out[field.name] = raw;
      }
    }
    return out;
  }

  function buildChangedFields(): { fields: Record<string, unknown>; error?: string } {
    if (!initial) return { fields: {}, error: "The document is still loading." };
    const out: Record<string, unknown> = {};
    for (const field of fields) {
      if (field.kind === "note") continue;
      if (field.kind === "boolean") {
        const before = initial.flags[field.name] === true;
        const now = flags[field.name] === true;
        if (before !== now) out[field.name] = now;
        continue;
      }
      const before = (initial.values[field.name] ?? "").trim();
      const now = (values[field.name] ?? "").trim();
      if (now === before) continue;
      switch (field.kind) {
        case "datetime":
          if (!now) {
            out[field.name] = null;
            break;
          }
          {
            const iso = localInputToIso(now);
            if (!iso) return { fields: {}, error: `${field.label} is not a valid date and time.` };
            out[field.name] = iso;
          }
          break;
        case "rich":
          out[field.name] = textToBlocks(now);
          break;
        case "blocks":
          out[field.name] = blocksToPortable(parseBlocksJson(now));
          break;
        case "object": {
          const value = jsonToObject(field.columns ?? [], now);
          // A fully cleared object unsets the field rather than storing blanks.
          out[field.name] = isBlankObject(value) ? null : value;
          break;
        }
        case "list":
          out[field.name] = compactRows(jsonToRows(field.columns ?? [], now));
          break;
        case "gallery":
          out[field.name] = gallerySubmitRows(now);
          break;
        case "tags":
          out[field.name] = textToTags(now);
          break;
        case "number":
          if (now === "") out[field.name] = null;
          else out[field.name] = Number(now);
          break;
        default:
          out[field.name] = now;
      }
    }

    if (showsScope) {
      const scopeChanged =
        scope.arm !== initial.scope.arm ||
        !sameSet(scope.regions, initial.scope.regions) ||
        !sameSet(scope.zones, initial.scope.zones) ||
        !sameSet(scope.chapters, initial.scope.chapters);
      if (scopeChanged) {
        out["arm"] = scope.arm;
        if (module !== "chapters") {
          out["regions"] = scope.regions;
          out["zones"] = scope.zones;
          out["chapters"] = scope.chapters;
        }
      }
    }
    return { fields: out };
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    setFormError(null);
    const validationError = validateForm();
    if (validationError) {
      setFormError(validationError);
      return;
    }

    if (isCreate) {
      try {
        const result = await createMutation.mutateAsync({
          module,
          fields: buildCreateFields(),
          // A region is its own unit, so it carries no pickable scope.
          scope: showsScope
            ? {
                arm: scope.arm,
                regions: module === "chapters" ? [] : scope.regions,
                zones: module === "chapters" ? [] : scope.zones,
                chapters: module === "chapters" ? [] : scope.chapters,
              }
            : { arm: "global", regions: [], zones: [], chapters: [] },
          ...(supportsPublication ? { publication } : {}),
        });
        if (result.ok) {
          const created = (values[config.titleField] ?? "").trim();
          toast.success(`“${created || noun}” created.`);
          onOpenChange(false);
        } else {
          setFormError(result.error ?? "Something went wrong. Please try again.");
        }
      } catch {
        setFormError("Something went wrong. Please try again.");
      }
      return;
    }

    if (!item) return;
    const changed = buildChangedFields();
    if (changed.error) {
      setFormError(changed.error);
      return;
    }
    if (Object.keys(changed.fields).length === 0) {
      toast.info("No changes to save.");
      return;
    }
    try {
      const result = await updateMutation.mutateAsync({
        module,
        id: item.id,
        fields: changed.fields,
      });
      if (result.ok) {
        toast.success("Changes saved.");
        onOpenChange(false);
      } else {
        setFormError(result.error ?? "Something went wrong. Please try again.");
      }
    } catch {
      setFormError("Something went wrong. Please try again.");
    }
  }

  const docFailed =
    !isCreate && (docQuery.isError || (docQuery.data !== undefined && !docQuery.data.ok));
  const docErrorMessage = docQuery.isError
    ? "Could not load this item."
    : docQuery.data && !docQuery.data.ok
      ? (docQuery.data.error ?? "Could not load this item.")
      : "Could not load this item.";
  const dataCurrent = !isCreate && docQuery.data?.ok === true && docQuery.data.id === item?.id;
  const loading = !isCreate && !docFailed && !(initial !== null && dataCurrent);

  function renderField(field: FormField) {
    const id = `editor-${field.name}`;
    const required = field.required ? " *" : "";
    const help = field.help ? <p className="text-xs text-muted-foreground">{field.help}</p> : null;
    const set = (value: string) => setValues((prev) => ({ ...prev, [field.name]: value }));

    if (field.kind === "note") {
      return (
        <div key={field.name} className="space-y-2 sm:col-span-2">
          <Label>{field.label}</Label>
          <p className="border border-border bg-muted/40 p-3 text-sm text-muted-foreground">
            {field.note}
          </p>
        </div>
      );
    }

    if (field.kind === "boolean") {
      return (
        <div key={field.name} className="flex items-center gap-2 sm:col-span-2">
          <Checkbox
            id={id}
            checked={flags[field.name] === true}
            onCheckedChange={(checked) =>
              setFlags((prev) => ({ ...prev, [field.name]: checked === true }))
            }
          />
          <Label htmlFor={id} className="cursor-pointer font-normal">
            {field.label}
          </Label>
          {field.help ? (
            <span className="text-xs text-muted-foreground">— {field.help}</span>
          ) : null}
        </div>
      );
    }

    if (field.kind === "select") {
      return (
        <div key={field.name} className="space-y-2">
          <Label htmlFor={id}>
            {field.label}
            {required}
          </Label>
          <Select value={values[field.name] ?? ""} onValueChange={set}>
            <SelectTrigger id={id} aria-label={field.label}>
              <SelectValue placeholder="Select…" />
            </SelectTrigger>
            <SelectContent>
              {field.options?.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.title}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {help}
        </div>
      );
    }

    if (field.kind === "blocks") {
      return (
        <BlocksField
          key={field.name}
          id={id}
          label={field.label}
          module={module}
          help={field.help}
          value={values[field.name] ?? ""}
          onChange={(next) => setValues((prev) => ({ ...prev, [field.name]: next }))}
        />
      );
    }

    if (field.kind === "image" || field.kind === "file") {
      return (
        <MediaField
          key={field.name}
          id={id}
          label={field.label}
          kind={field.kind}
          module={module}
          value={values[field.name] ?? ""}
          previewUrl={previews[field.name]?.url ?? null}
          help={field.help}
          onChange={(assetId, url) => {
            setValues((prev) => ({ ...prev, [field.name]: assetId }));
            setPreviews((prev) => ({ ...prev, [field.name]: { url, name: null } }));
          }}
        />
      );
    }

    if (field.kind === "object") {
      const columns = field.columns ?? [];
      const current = jsonToObject(columns, values[field.name] ?? "");
      const setColumn = (name: string, value: string) =>
        setValues((prev) => ({
          ...prev,
          [field.name]: objectToJson(columns, { ...current, [name]: value }),
        }));
      return (
        <div key={field.name} className="space-y-3 rounded-lg border p-4 sm:col-span-2">
          <div className="space-y-2">
            <Label>
              {field.label}
              {required}
            </Label>
            {help}
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {columns.map((column) => (
              <div key={column.name} className="space-y-1.5">
                <Label htmlFor={`${id}-${column.name}`} className="text-muted-foreground">
                  {column.label}
                </Label>
                <Input
                  id={`${id}-${column.name}`}
                  type={column.kind === "url" ? "url" : "text"}
                  value={current[column.name] ?? ""}
                  onChange={(event) => setColumn(column.name, event.target.value)}
                  placeholder={column.placeholder}
                />
              </div>
            ))}
          </div>
        </div>
      );
    }

    if (field.kind === "list") {
      const columns = field.columns ?? [];
      const rows = jsonToRows(columns, values[field.name] ?? "");
      const write = (next: Array<Record<string, string>>) =>
        setValues((prev) => ({ ...prev, [field.name]: rowsToJson(columns, next) }));
      const emptyRow = (): Record<string, string> => {
        const row: Record<string, string> = {};
        for (const column of columns) row[column.name] = "";
        return row;
      };
      return (
        <div key={field.name} className="space-y-3 rounded-lg border p-4 sm:col-span-2">
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-2">
              <Label>
                {field.label}
                {required}
              </Label>
              {help}
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => write([...rows, emptyRow()])}
              disabled={rows.length >= 50}
            >
              {field.addLabel ?? "Add entry"}
            </Button>
          </div>
          {rows.length === 0 ? (
            <p className="text-xs text-muted-foreground">No entries yet.</p>
          ) : (
            <div className="space-y-3">
              {rows.map((row, index) => (
                <div key={index} className="space-y-3 rounded-md border p-3">
                  <div className="grid gap-3 sm:grid-cols-2">
                    {columns.map((column) => {
                      const inputId = `${id}-${index}-${column.name}`;
                      const setCell = (value: string) =>
                        write(
                          rows.map((entry, rowIndex) =>
                            rowIndex === index ? { ...entry, [column.name]: value } : entry,
                          ),
                        );
                      return (
                        <div key={column.name} className="space-y-1.5">
                          <Label htmlFor={inputId} className="text-muted-foreground">
                            {column.label}
                          </Label>
                          {column.kind === "select" ? (
                            <Select value={row[column.name] ?? ""} onValueChange={setCell}>
                              <SelectTrigger id={inputId} aria-label={column.label}>
                                <SelectValue placeholder="Select..." />
                              </SelectTrigger>
                              <SelectContent>
                                {(column.options ?? []).map((option) => (
                                  <SelectItem key={option.value} value={option.value}>
                                    {option.title}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          ) : (
                            <Input
                              id={inputId}
                              type={column.kind === "url" ? "url" : "text"}
                              value={row[column.name] ?? ""}
                              onChange={(event) => setCell(event.target.value)}
                              placeholder={column.placeholder}
                            />
                          )}
                        </div>
                      );
                    })}
                  </div>
                  <div className="flex justify-end">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => write(rows.filter((_, rowIndex) => rowIndex !== index))}
                    >
                      Remove
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      );
    }

    if (field.kind === "gallery") {
      const rows = jsonToRows(GALLERY_COLUMNS, values[field.name] ?? "");
      const write = (next: Array<Record<string, string>>) =>
        setValues((prev) => ({ ...prev, [field.name]: rowsToJson(GALLERY_COLUMNS, next) }));
      return (
        <div key={field.name} className="space-y-3 rounded-lg border p-4 sm:col-span-2">
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-2">
              <Label>
                {field.label}
                {required}
              </Label>
              {help}
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => write([...rows, { image: "", alt: "", caption: "", url: "" }])}
              disabled={rows.length >= MAX_GALLERY_ROWS}
            >
              {field.addLabel ?? "Add photo"}
            </Button>
          </div>
          {rows.length === 0 ? (
            <p className="text-xs text-muted-foreground">No photos yet.</p>
          ) : (
            <div className="space-y-3">
              {rows.map((row, index) => (
                <div key={index} className="space-y-3 rounded-md border p-3">
                  <MediaField
                    id={`${id}-${index}`}
                    label="Photo"
                    kind="image"
                    module={module}
                    value={row["image"] ?? ""}
                    previewUrl={row["url"] || null}
                    onChange={(assetId, url) =>
                      write(
                        rows.map((entry, rowIndex) =>
                          rowIndex === index ? { ...entry, image: assetId, url: url ?? "" } : entry,
                        ),
                      )
                    }
                  />
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label htmlFor={`${id}-${index}-alt`} className="text-muted-foreground">
                        Alt text
                      </Label>
                      <Input
                        id={`${id}-${index}-alt`}
                        type="text"
                        value={row["alt"] ?? ""}
                        onChange={(event) =>
                          write(
                            rows.map((entry, rowIndex) =>
                              rowIndex === index ? { ...entry, alt: event.target.value } : entry,
                            ),
                          )
                        }
                        placeholder="Briefly describes the photo"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor={`${id}-${index}-caption`} className="text-muted-foreground">
                        Caption
                      </Label>
                      <Input
                        id={`${id}-${index}-caption`}
                        type="text"
                        value={row["caption"] ?? ""}
                        onChange={(event) =>
                          write(
                            rows.map((entry, rowIndex) =>
                              rowIndex === index
                                ? { ...entry, caption: event.target.value }
                                : entry,
                            ),
                          )
                        }
                        placeholder="Optional caption"
                      />
                    </div>
                  </div>
                  <div className="flex justify-end">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => write(rows.filter((_, rowIndex) => rowIndex !== index))}
                    >
                      Remove
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      );
    }

    if (field.kind === "textarea" || field.kind === "rich" || field.kind === "tags") {
      return (
        <div key={field.name} className="space-y-2 sm:col-span-2">
          <Label htmlFor={id}>
            {field.label}
            {required}
          </Label>
          <Textarea
            id={id}
            rows={field.rows ?? 4}
            value={values[field.name] ?? ""}
            onChange={(event) => set(event.target.value)}
            placeholder={field.placeholder}
          />
          {help}
        </div>
      );
    }

    const inputType =
      field.kind === "datetime"
        ? "datetime-local"
        : field.kind === "date"
          ? "date"
          : field.kind === "number"
            ? "number"
            : field.kind === "url"
              ? "url"
              : "text";
    return (
      <div key={field.name} className="space-y-2">
        <Label htmlFor={id}>
          {field.label}
          {required}
        </Label>
        <Input
          id={id}
          type={inputType}
          value={values[field.name] ?? ""}
          onChange={(event) => set(event.target.value)}
          placeholder={field.placeholder}
        />
        {help}
      </div>
    );
  }

  const title = isCreate
    ? `New ${noun}`
    : `Edit “${item?.title ?? docQuery.data?.title ?? "item"}”`;

  /** One optional unit picker for schemas that store a single reference. */
  function renderSingleUnit(
    label: string,
    idSuffix: string,
    options: ScopeUnitOption[],
    selected: string[],
    key: UnitKey,
  ) {
    return (
      <div className="space-y-2">
        <Label htmlFor={`editor-scope-${idSuffix}`}>{label}</Label>
        <Select
          value={selected[0] ?? NO_UNIT}
          onValueChange={(next) => changeUnits(key, next === NO_UNIT ? [] : [next])}
        >
          <SelectTrigger id={`editor-scope-${idSuffix}`} aria-label={label}>
            <SelectValue placeholder="None" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={NO_UNIT}>None</SelectItem>
            {options.map((option) => (
              <SelectItem key={option.slug} value={option.slug}>
                {option.title}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    );
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) setFormError(null);
        onOpenChange(next);
      }}
    >
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>
            {isCreate
              ? `Add a new ${noun} to the content store.`
              : "Update the details below. Text you leave untouched keeps its Studio formatting."}
          </DialogDescription>
        </DialogHeader>

        {docFailed ? (
          <Alert variant="destructive">
            <AlertTitle>Cannot edit</AlertTitle>
            <AlertDescription>{docErrorMessage}</AlertDescription>
          </Alert>
        ) : loading ? (
          <div className="space-y-3">
            {Array.from({ length: 6 }).map((_, index) => (
              <Skeleton key={index} className="h-10 w-full" />
            ))}
          </div>
        ) : (
          <form onSubmit={submit} noValidate className="space-y-5">
            {formError ? (
              <Alert variant="destructive">
                <AlertDescription>{formError}</AlertDescription>
              </Alert>
            ) : null}

            <div className="grid gap-4 sm:grid-cols-2">{fields.map(renderField)}</div>

            {showsScope ? (
              <div className="space-y-4 rounded-lg border p-4">
                <div>
                  <p className="text-sm font-medium">Scope</p>
                  <p className="text-xs text-muted-foreground">
                    {module === "chapters"
                      ? "Which arm this chapter belongs to."
                      : module === "leadership"
                        ? "Where this leader belongs. Chapter admins: your chapter is already selected."
                        : "Who sees this item. Keep Global Network for network-wide content."}
                  </p>
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-2">
                    <Label htmlFor="editor-arm">Arm</Label>
                    <Select value={scope.arm} onValueChange={changeArm}>
                      <SelectTrigger id="editor-arm" aria-label="Arm">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {(scopeOptions?.ok ? scopeOptions.arms : [scope.arm]).map((arm) => (
                          <SelectItem key={arm} value={arm}>
                            {armLabel(arm)}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  {module !== "chapters" &&
                  config.singleRefs?.region &&
                  assignableRegions.length > 0
                    ? renderSingleUnit(
                        "Region",
                        "region",
                        assignableRegions,
                        scope.regions,
                        "regions",
                      )
                    : null}
                  {module !== "chapters" &&
                  !config.singleRefs?.region &&
                  assignableRegions.length > 0 ? (
                    <UnitMultiSelect
                      label="Regions"
                      options={assignableRegions}
                      selected={scope.regions}
                      onChange={(next) => changeUnits("regions", next)}
                    />
                  ) : null}
                  {module !== "chapters" && config.singleRefs?.zone && assignableZones.length > 0
                    ? renderSingleUnit("Zone", "zone", assignableZones, scope.zones, "zones")
                    : null}
                  {module !== "chapters" &&
                  !config.singleRefs?.zone &&
                  assignableZones.length > 0 ? (
                    <UnitMultiSelect
                      label="Zones"
                      options={assignableZones}
                      selected={scope.zones}
                      onChange={(next) => changeUnits("zones", next)}
                    />
                  ) : null}
                  {module !== "chapters" &&
                  config.singleRefs?.chapter &&
                  assignableChapters.length > 0
                    ? renderSingleUnit(
                        "Chapter",
                        "chapter",
                        assignableChapters,
                        scope.chapters,
                        "chapters",
                      )
                    : null}
                  {module !== "chapters" &&
                  !config.singleRefs?.chapter &&
                  assignableChapters.length > 0 ? (
                    <UnitMultiSelect
                      label="Chapters"
                      options={assignableChapters}
                      selected={scope.chapters}
                      onChange={(next) => changeUnits("chapters", next)}
                    />
                  ) : null}
                </div>
              </div>
            ) : null}

            {isCreate && supportsPublication ? (
              <div className="space-y-2 rounded-lg border p-4">
                <Label htmlFor="editor-publication">Visibility</Label>
                <Select value={publication} onValueChange={setPublication}>
                  <SelectTrigger id="editor-publication" aria-label="Visibility">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="draft">Draft — hidden from the public site</SelectItem>
                    <SelectItem value="published">Published — visible immediately</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            ) : null}

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
                disabled={busy}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={busy}>
                {busy ? "Saving…" : isCreate ? `Create ${noun}` : "Save changes"}
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}

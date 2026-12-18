"use client";

import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, Download, Inbox, RotateCcw } from "lucide-react";

import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAdminSession } from "@/components/admin/admin-session";
import {
  exportNewsletterAction,
  listSubmissionsAction,
  setSubmissionHandledAction,
  type SubmissionRow,
} from "@/admin/submissions/server";
import {
  SUBMISSION_KINDS,
  SUBMISSION_KIND_LABELS,
  giftSummary,
  type SubmissionKind,
} from "@/forms/validate";

export const Route = createFileRoute("/admin/_layout/submissions")({
  component: SubmissionsPage,
  head: () => ({
    meta: [{ title: "Submissions · Admin · CMDA Nigeria" }],
  }),
});

const DETAIL_LABELS: [string, string][] = [
  ["payment", "Payment method"],
  ["frequency", "Frequency"],
  ["country", "Country"],
  ["region", "Region"],
  ["firstTime", "First-time donor"],
  ["donorId", "Donor ID"],
];

function formatDate(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" });
}

function csvCell(value: string): string {
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return `"${safe.replace(/"/g, '""')}"`;
}

function SubmissionCard({
  row,
  canWrite,
  onToggle,
  busy,
}: {
  row: SubmissionRow;
  canWrite: boolean;
  onToggle: (row: SubmissionRow) => void;
  busy: boolean;
}) {
  const gift = giftSummary(row.details);
  const lines = Array.isArray(row.details?.["lines"])
    ? (row.details["lines"] as { label: string; amount: number }[])
    : [];
  const currency = typeof row.details?.["currency"] === "string" ? row.details["currency"] : "";
  return (
    <Card className={row.status === "handled" ? "opacity-70" : undefined}>
      <CardContent className="space-y-3 p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="outline">{SUBMISSION_KIND_LABELS[row.kind]}</Badge>
              {row.status === "new" ? (
                <Badge>New</Badge>
              ) : (
                <Badge variant="secondary">
                  Handled{row.handledBy ? ` by ${row.handledBy}` : ""}
                </Badge>
              )}
              <span className="text-xs text-muted-foreground">{formatDate(row.createdAt)}</span>
            </div>
            <p className="font-medium">
              {row.name ?? row.email}
              {row.name ? (
                <a
                  href={`mailto:${row.email}`}
                  className="ml-2 text-sm font-normal text-primary underline-offset-2 hover:underline"
                >
                  {row.email}
                </a>
              ) : null}
              {row.phone ? (
                <span className="ml-2 text-sm font-normal text-muted-foreground">{row.phone}</span>
              ) : null}
            </p>
          </div>
          {canWrite && row.kind !== "newsletter" ? (
            <Button
              size="sm"
              variant={row.status === "new" ? "default" : "outline"}
              disabled={busy}
              onClick={() => onToggle(row)}
            >
              {row.status === "new" ? (
                <>
                  <Check className="mr-1.5 h-3.5 w-3.5" aria-hidden />
                  Mark handled
                </>
              ) : (
                <>
                  <RotateCcw className="mr-1.5 h-3.5 w-3.5" aria-hidden />
                  Reopen
                </>
              )}
            </Button>
          ) : null}
        </div>

        {row.subject ? <p className="text-sm font-semibold">{row.subject}</p> : null}
        {row.message ? (
          <p className="whitespace-pre-wrap text-sm leading-relaxed text-muted-foreground">
            {row.message}
          </p>
        ) : null}

        {gift ? (
          <div className="rounded-md border bg-muted/30 p-3 text-sm">
            <p className="font-semibold">{gift}</p>
            {lines.length > 1 ? (
              <ul className="mt-1 space-y-0.5 text-xs text-muted-foreground">
                {lines.map((line) => (
                  <li key={line.label}>
                    {line.label}: {currency} {line.amount.toLocaleString("en-NG")}
                  </li>
                ))}
              </ul>
            ) : null}
            <dl className="mt-2 grid gap-x-6 gap-y-1 text-xs sm:grid-cols-2">
              {DETAIL_LABELS.map(([key, label]) =>
                typeof row.details?.[key] === "string" ? (
                  <div key={key} className="flex gap-2">
                    <dt className="text-muted-foreground">{label}:</dt>
                    <dd>{row.details[key] as string}</dd>
                  </div>
                ) : null,
              )}
            </dl>
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}

function SubmissionsPage() {
  const session = useAdminSession();
  const queryClient = useQueryClient();
  const [kind, setKind] = useState<SubmissionKind | "all">("all");
  const [exportError, setExportError] = useState<string | null>(null);

  const canRead = session.data?.permissions.includes("submissions.read") === true;
  const canWrite = session.data?.permissions.includes("submissions.write") === true;

  const list = useQuery({
    queryKey: ["admin-submissions", kind] as const,
    queryFn: () => listSubmissionsAction({ data: kind === "all" ? null : kind }),
    enabled: canRead,
    staleTime: 15_000,
    retry: false,
  });

  const toggle = useMutation({
    mutationFn: (row: SubmissionRow) =>
      setSubmissionHandledAction({ data: { id: row.id, handled: row.status === "new" } }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["admin-submissions"] });
    },
  });

  async function exportNewsletter() {
    setExportError(null);
    const result = await exportNewsletterAction();
    if (!result.ok) {
      setExportError(result.error);
      return;
    }
    const csv =
      [["Email", "Signed up"].map(csvCell).join(",")]
        .concat(result.rows.map((row) => [row.email, row.createdAt].map(csvCell).join(",")))
        .join("\r\n") + "\r\n";
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `newsletter-signups-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }

  if (!canRead) {
    return (
      <div className="rounded-lg border border-dashed bg-background/60 p-12 text-center">
        <Inbox className="mx-auto h-8 w-8 text-muted-foreground" />
        <h2 className="mt-4 font-display text-xl font-bold tracking-tight">No access</h2>
        <p className="mt-1.5 text-sm text-muted-foreground">
          You don’t hold the <code className="text-primary">submissions.read</code> permission.
        </p>
      </div>
    );
  }

  const counts = list.data?.counts ?? {};
  const rows = list.data?.rows ?? [];
  const toggleError =
    toggle.data && !toggle.data.ok ? (toggle.data.error ?? "Could not update.") : null;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold tracking-tight">Submissions</h2>
          <p className="mt-1.5 text-sm text-muted-foreground">
            Messages, newsletter sign-ups and giving forms sent from the public website.
          </p>
        </div>
        <Button variant="outline" onClick={exportNewsletter}>
          <Download className="mr-2 h-4 w-4" />
          Export newsletter list
        </Button>
      </div>

      <Tabs value={kind} onValueChange={(value) => setKind(value as SubmissionKind | "all")}>
        <TabsList className="flex h-auto flex-wrap">
          <TabsTrigger value="all">All</TabsTrigger>
          {SUBMISSION_KINDS.map((entry) => {
            const open = counts[entry]?.open ?? 0;
            return (
              <TabsTrigger key={entry} value={entry}>
                {SUBMISSION_KIND_LABELS[entry]}
                {entry !== "newsletter" && open > 0 ? (
                  <Badge className="ml-1.5 h-5 px-1.5">{open}</Badge>
                ) : entry === "newsletter" && (counts[entry]?.total ?? 0) > 0 ? (
                  <span className="ml-1.5 text-xs text-muted-foreground">
                    {counts[entry]?.total}
                  </span>
                ) : null}
              </TabsTrigger>
            );
          })}
        </TabsList>
      </Tabs>

      {exportError || toggleError ? (
        <Alert variant="destructive">
          <AlertDescription>{exportError ?? toggleError}</AlertDescription>
        </Alert>
      ) : null}

      {list.isLoading ? (
        <div className="space-y-3">
          <Skeleton className="h-28 w-full" />
          <Skeleton className="h-28 w-full" />
        </div>
      ) : list.data && !list.data.ok ? (
        <Alert variant="destructive">
          <AlertDescription>{list.data.error}</AlertDescription>
        </Alert>
      ) : rows.length === 0 ? (
        <div className="rounded-lg border border-dashed p-12 text-center text-sm text-muted-foreground">
          Nothing here yet.
        </div>
      ) : (
        <div className="space-y-3">
          {rows.map((row) => (
            <SubmissionCard
              key={row.id}
              row={row}
              canWrite={canWrite}
              busy={toggle.isPending}
              onToggle={(target) => toggle.mutate(target)}
            />
          ))}
          {list.data?.truncated ? (
            <p className="text-center text-xs text-muted-foreground">
              Showing the latest {rows.length}. Older submissions are kept in the database.
            </p>
          ) : null}
        </div>
      )}
    </div>
  );
}

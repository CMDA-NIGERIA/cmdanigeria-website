"use client";

import { useMemo, useState } from "react";
import { Download, Upload } from "lucide-react";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import {
  BULK_IMPORT_MAX_ROWS,
  bulkResultsToCsv,
  matchChapter,
  parseBulkImport,
  type BulkImportResultRow,
  type BulkImportStatus,
  type ChapterRef,
} from "@/admin/data/bulk-import";
import { useBulkImportChapterAdmins } from "./admin-data";

const EXAMPLE = `Name, Email, Chapter
Ada Okafor, ada.okafor@example.com, unth
Tunde Bello, tunde.bello@example.com, CMDA LUTH Chapter`;

const STATUS_LABEL: Record<BulkImportStatus, string> = {
  created: "Account created",
  role_added: "Chapter added",
  already_admin: "No change",
  error: "Not added",
};

function downloadCsv(results: BulkImportResultRow[]) {
  const loginUrl = `${window.location.origin}/admin/login`;
  const blob = new Blob([bulkResultsToCsv(results, loginUrl)], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `chapter-admins-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export function BulkImportDialog({
  open,
  onOpenChange,
  chapters,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Chapters this actor may assign chapter admins to. */
  chapters: ChapterRef[];
}) {
  const [text, setText] = useState("");
  const [results, setResults] = useState<BulkImportResultRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [downloaded, setDownloaded] = useState(false);
  const mutation = useBulkImportChapterAdmins();

  const parsed = useMemo(() => parseBulkImport(text), [text]);
  const unmatched = useMemo(
    () => parsed.rows.filter((row) => !matchChapter(row.chapter, chapters)),
    [parsed.rows, chapters],
  );
  const created = results?.filter((row) => row.status === "created").length ?? 0;

  function reset() {
    setText("");
    setResults(null);
    setError(null);
    setDownloaded(false);
  }

  function close(next: boolean) {
    if (!next && results && created > 0 && !downloaded) {
      const leave = window.confirm(
        "The temporary passwords are shown only once. Close without downloading them?",
      );
      if (!leave) return;
    }
    if (!next) reset();
    onOpenChange(next);
  }

  async function submit() {
    setError(null);
    if (parsed.rows.length === 0) {
      setError("Paste at least one admin.");
      return;
    }
    try {
      const response = await mutation.mutateAsync(parsed.rows);
      if (!response.ok) {
        setError(response.error ?? "Something went wrong. Please try again.");
        return;
      }
      setResults(response.results);
    } catch {
      setError("Something went wrong. Please try again.");
    }
  }

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>Bulk add chapter admins</DialogTitle>
          <DialogDescription>
            Paste one admin per line: name, email and chapter. You can copy the three columns
            straight from a spreadsheet. Up to {BULK_IMPORT_MAX_ROWS} at a time.
          </DialogDescription>
        </DialogHeader>

        {results === null ? (
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="bulk-import-text">Admins</Label>
              <Textarea
                id="bulk-import-text"
                rows={9}
                value={text}
                onChange={(event) => setText(event.target.value)}
                placeholder={EXAMPLE}
                className="font-mono text-xs"
              />
              <p className="text-xs text-muted-foreground">
                For the chapter, use its web address (for example <code>unth</code> from
                /chapters/unth) or its exact name. People who already have an account keep their
                password and get the chapter added.
              </p>
            </div>

            {text.trim() ? (
              <p className="text-sm">
                <strong>{parsed.rows.length}</strong> admin{parsed.rows.length === 1 ? "" : "s"}{" "}
                ready
                {parsed.errors.length > 0 ? `, ${parsed.errors.length} line(s) skipped` : ""}.
              </p>
            ) : null}

            {parsed.errors.length > 0 ? (
              <Alert variant="destructive">
                <AlertTitle>These lines will be skipped</AlertTitle>
                <AlertDescription>
                  <ul className="mt-1 list-disc space-y-0.5 pl-4 text-xs">
                    {parsed.errors.slice(0, 10).map((entry) => (
                      <li key={`${entry.line}-${entry.message}`}>
                        Line {entry.line}: {entry.message}
                      </li>
                    ))}
                  </ul>
                </AlertDescription>
              </Alert>
            ) : null}

            {unmatched.length > 0 ? (
              <Alert>
                <AlertTitle>Chapter not recognised</AlertTitle>
                <AlertDescription>
                  <ul className="mt-1 list-disc space-y-0.5 pl-4 text-xs">
                    {unmatched.slice(0, 10).map((row) => (
                      <li key={row.line}>
                        Line {row.line}: “{row.chapter}” doesn't match a chapter you can assign.
                      </li>
                    ))}
                  </ul>
                </AlertDescription>
              </Alert>
            ) : null}

            <details className="rounded-md border p-3 text-sm">
              <summary className="cursor-pointer font-medium">
                Chapters you can assign ({chapters.length})
              </summary>
              <div className="mt-2 max-h-48 overflow-y-auto">
                <table className="w-full text-xs">
                  <tbody>
                    {[...chapters]
                      .sort((a, b) => a.name.localeCompare(b.name))
                      .map((chapter) => (
                        <tr key={chapter.slug} className="border-b last:border-0">
                          <td className="py-1 pr-3">{chapter.name}</td>
                          <td className="py-1 pr-3 font-mono">{chapter.slug}</td>
                          <td className="py-1 capitalize text-muted-foreground">{chapter.arm}</td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            </details>

            {error ? (
              <Alert variant="destructive">
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            ) : null}
          </div>
        ) : (
          <div className="space-y-4">
            {created > 0 ? (
              <Alert>
                <AlertTitle>Download the temporary passwords now</AlertTitle>
                <AlertDescription>
                  They are shown only this once. Send each new admin their email, temporary password
                  and the sign-in page, and ask them to change the password after they first sign in
                  (from the account menu: Change password).
                </AlertDescription>
              </Alert>
            ) : null}
            <div className="overflow-x-auto rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead>Chapter</TableHead>
                    <TableHead>Result</TableHead>
                    <TableHead>Temporary password</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {results.map((row) => (
                    <TableRow key={`${row.line}-${row.email}`}>
                      <TableCell>
                        <div className="font-medium">{row.name}</div>
                        <div className="text-xs text-muted-foreground">{row.email}</div>
                      </TableCell>
                      <TableCell className="text-sm">{row.chapterName ?? "—"}</TableCell>
                      <TableCell>
                        <Badge variant={row.status === "error" ? "destructive" : "secondary"}>
                          {STATUS_LABEL[row.status]}
                        </Badge>
                        {row.message ? (
                          <div className="mt-1 max-w-xs text-xs text-muted-foreground">
                            {row.message}
                          </div>
                        ) : null}
                      </TableCell>
                      <TableCell className="font-mono text-xs">
                        {row.temporaryPassword ?? ""}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </div>
        )}

        <DialogFooter>
          {results === null ? (
            <>
              <Button type="button" variant="outline" onClick={() => close(false)}>
                Cancel
              </Button>
              <Button
                type="button"
                onClick={submit}
                disabled={mutation.isPending || parsed.rows.length === 0}
              >
                <Upload className="mr-2 h-4 w-4" />
                {mutation.isPending
                  ? "Adding…"
                  : `Add ${parsed.rows.length || ""} admin${parsed.rows.length === 1 ? "" : "s"}`}
              </Button>
            </>
          ) : (
            <>
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  downloadCsv(results);
                  setDownloaded(true);
                }}
              >
                <Download className="mr-2 h-4 w-4" />
                Download results (CSV)
              </Button>
              <Button type="button" onClick={() => close(false)}>
                Done
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

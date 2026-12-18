import { describe, expect, it } from "vitest";
import { checkPasswordPolicy } from "../auth/password-policy";
import {
  BULK_IMPORT_MAX_ROWS,
  bulkResultsToCsv,
  generateTemporaryPassword,
  matchChapter,
  parseBulkImport,
} from "./bulk-import";

describe("parseBulkImport", () => {
  it("reads comma rows and skips a header and blank lines", () => {
    const { rows, errors } = parseBulkImport(
      "Name, Email, Chapter\n\nAda Okafor, Ada@Example.com , unth\n",
    );
    expect(errors).toEqual([]);
    expect(rows).toEqual([
      { line: 3, name: "Ada Okafor", email: "ada@example.com", chapter: "unth" },
    ]);
  });

  it("reads tab-separated rows pasted from a spreadsheet", () => {
    const { rows } = parseBulkImport("Tunde Bello\ttunde@example.com\tCMDA LUTH Chapter");
    expect(rows[0]).toMatchObject({ name: "Tunde Bello", chapter: "CMDA LUTH Chapter" });
  });

  it("handles quoted cells containing commas", () => {
    const { rows } = parseBulkImport('"Okafor, Ada",ada@example.com,unth');
    expect(rows[0]?.name).toBe("Okafor, Ada");
  });

  it("reports missing values, bad emails and duplicates by line", () => {
    const { rows, errors } = parseBulkImport(
      "Ada, ada@example.com\nBad, not-an-email, unth\nAda, ada@example.com, unth\nAda, ADA@example.com, UNTH",
    );
    expect(rows).toHaveLength(1);
    expect(errors.map((entry) => entry.line)).toEqual([1, 2, 4]);
  });

  it("caps the number of rows", () => {
    const text = Array.from(
      { length: BULK_IMPORT_MAX_ROWS + 5 },
      (_, i) => `Person ${i}, p${i}@example.com, unth`,
    ).join("\n");
    const { rows, errors } = parseBulkImport(text);
    expect(rows).toHaveLength(BULK_IMPORT_MAX_ROWS);
    expect(errors).toHaveLength(1);
  });
});

describe("matchChapter", () => {
  const chapters = [
    { slug: "unth", name: "University of Nigeria Teaching Hospital", arm: "students" },
    { slug: "luth", name: "CMDA LUTH Chapter", arm: "students" },
    { slug: "dup-a", name: "Same Name", arm: "students" },
    { slug: "dup-b", name: "Same Name", arm: "doctors" },
  ];

  it("matches by slug, case-insensitively", () => {
    expect(matchChapter(" UNTH ", chapters)?.slug).toBe("unth");
  });

  it("matches by exact name ignoring punctuation and case", () => {
    expect(matchChapter("cmda luth chapter.", chapters)?.slug).toBe("luth");
  });

  it("refuses ambiguous or unknown names", () => {
    expect(matchChapter("Same Name", chapters)).toBeNull();
    expect(matchChapter("Nowhere", chapters)).toBeNull();
  });
});

describe("generateTemporaryPassword", () => {
  it("produces a policy-compliant grouped password", () => {
    for (let i = 0; i < 50; i += 1) {
      const password = generateTemporaryPassword({ email: "a@example.com", name: "Ada" });
      expect(password).toMatch(/^[A-Za-z2-9]{4}(-[A-Za-z2-9]{4}){3}$/);
      expect(password).not.toMatch(/[0O1lI]/);
      expect(checkPasswordPolicy(password)).toBeNull();
    }
  });

  it("produces different passwords each time", () => {
    const seen = new Set(Array.from({ length: 20 }, () => generateTemporaryPassword()));
    expect(seen.size).toBe(20);
  });
});

describe("bulkResultsToCsv", () => {
  it("quotes cells and neutralises spreadsheet formulas", () => {
    const csv = bulkResultsToCsv(
      [
        {
          line: 1,
          name: '=HYPERLINK("x")',
          email: "a@example.com",
          chapterSlug: "unth",
          chapterName: "UNTH",
          status: "created",
          temporaryPassword: "abcd-efgh-jkmn-pqrs",
        },
      ],
      "https://example.org/admin/login",
    );
    const lines = csv.trim().split("\r\n");
    expect(lines).toHaveLength(2);
    expect(lines[1]).toContain(`"'=HYPERLINK(""x"")"`);
    expect(lines[1]).toContain('"abcd-efgh-jkmn-pqrs"');
  });
});

import { describe, expect, it } from "vitest";
import { SUBMISSIONS_DDL } from "./table";

describe("SUBMISSIONS_DDL", () => {
  it("covers the table and its indexes, all idempotent", () => {
    expect(SUBMISSIONS_DDL).toHaveLength(4);
    expect(SUBMISSIONS_DDL[0]).toContain("create table if not exists admin_form_submissions");
    for (const statement of SUBMISSIONS_DDL) expect(statement).toMatch(/if not exists/);
  });
});

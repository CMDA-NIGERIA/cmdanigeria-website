import { describe, expect, it } from "vitest";
import { giftSummary, validateSubmission } from "./validate";
import { notificationText } from "./notify";

describe("validateSubmission", () => {
  it("rejects unknown forms and bad emails", () => {
    expect(validateSubmission({ kind: "spam", email: "a@b.co" }).ok).toBe(false);
    expect(validateSubmission({ kind: "newsletter", email: "nope" }).ok).toBe(false);
    expect(validateSubmission(null).ok).toBe(false);
  });

  it("accepts a newsletter email and normalises it", () => {
    const result = validateSubmission({ kind: "newsletter", email: "  Ada@Example.COM " });
    expect(result).toEqual({
      ok: true,
      data: {
        kind: "newsletter",
        name: null,
        email: "ada@example.com",
        phone: null,
        subject: null,
        message: null,
        details: null,
      },
    });
  });

  it("requires name, subject and message on the contact form", () => {
    const base = { kind: "contact", email: "a@example.com", name: "Ada", subject: "Hi" };
    expect(validateSubmission({ ...base, message: "  " }).ok).toBe(false);
    expect(validateSubmission({ ...base, name: "", message: "Hello" }).ok).toBe(false);
    const ok = validateSubmission({ ...base, message: "Hello\nthere\u0007" });
    expect(ok.ok && ok.data.message).toBe("Hello\nthere");
  });

  it("caps long text", () => {
    const result = validateSubmission({
      kind: "contact",
      email: "a@example.com",
      name: "Ada",
      subject: "Hi",
      message: "x".repeat(9000),
    });
    expect(result.ok && result.data.message?.length).toBe(5000);
  });

  it("recomputes the gift total on the server and fixes NGN for Nigeria forms", () => {
    const result = validateSubmission({
      kind: "donation",
      email: "a@example.com",
      name: "Ada",
      gift: {
        lines: [
          { label: "Missions", amount: 5000 },
          { label: "Students", amount: 2500.5 },
        ],
        currency: "USD",
        payment: "transfer",
        frequency: "monthly",
      },
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.data.details).toMatchObject({
      total: 7500.5,
      currency: "NGN",
      payment: "transfer",
      frequency: "monthly",
    });
  });

  it("lets a pledge omit the payment method but not a donation", () => {
    const gift = { lines: [{ label: "Missions", amount: 100 }] };
    const base = { email: "a@example.com", name: "Ada", gift };
    expect(validateSubmission({ ...base, kind: "pledge" }).ok).toBe(true);
    expect(validateSubmission({ ...base, kind: "donation" }).ok).toBe(false);
  });

  it("rejects empty, negative, huge or zero gifts", () => {
    const base = { kind: "donation", email: "a@example.com", name: "Ada" };
    const gift = (lines: unknown) => ({ ...base, gift: { lines, payment: "card" } });
    expect(validateSubmission(gift([])).ok).toBe(false);
    expect(validateSubmission(gift([{ label: "A", amount: -5 }])).ok).toBe(false);
    expect(validateSubmission(gift([{ label: "A", amount: 1e20 }])).ok).toBe(false);
    expect(validateSubmission(gift([{ label: "A", amount: 0 }])).ok).toBe(false);
    expect(validateSubmission(gift([{ label: "A", amount: "100" }])).ok).toBe(false);
  });

  it("requires a currency on the Global Network form", () => {
    const base = {
      kind: "global_gift",
      email: "a@example.com",
      name: "Ada",
      gift: { lines: [{ label: "Regional Meeting", amount: 50 }], payment: "card" },
    };
    expect(validateSubmission(base).ok).toBe(false);
    const ok = validateSubmission({
      ...base,
      gift: { ...base.gift, currency: "USD", region: "West" },
    });
    expect(ok.ok && ok.data.details).toMatchObject({ currency: "USD", region: "West" });
  });
});

describe("giftSummary and notificationText", () => {
  it("summarises a gift and lists details in the staff email", () => {
    const result = validateSubmission({
      kind: "global_gift",
      email: "a@example.com",
      name: "Ada Okafor",
      gift: {
        lines: [{ label: "Regional Meeting", amount: 1500 }],
        currency: "USD",
        payment: "card",
        country: "Ghana",
      },
    });
    if (!result.ok) throw new Error("expected valid");
    expect(giftSummary(result.data.details)).toBe("USD 1,500 to Regional Meeting");
    const text = notificationText(result.data, "https://example.org/admin/submissions");
    expect(text).toContain("Name: Ada Okafor");
    expect(text).toContain("Country: Ghana");
    expect(text).toContain("https://example.org/admin/submissions");
  });
});

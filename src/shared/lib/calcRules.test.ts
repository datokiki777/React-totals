import { describe, expect, it } from "vitest";
import calcSrc from "./calc.ts?raw";
import moneySrc from "./money.ts?raw";
import statusesSrc from "./statuses.ts?raw";
import datesSrc from "./dates.ts?raw";
import { computePeriodTotals } from "./calc";
import { buildCalcScheme, CALC_FINGERPRINT, CALC_RULES } from "./calcRules";
import { en } from "../../i18n/locales/en";
import { ka } from "../../i18n/locales/ka";
import { translate } from "../../i18n/translate";

/** Comments and whitespace do not change the maths, so they do not change the fingerprint. */
function fingerprintOf(...sources: string[]): string {
  const text = sources
    .join("\n")
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/\/\/.*$/gm, "")
    .replace(/\s+/g, "");
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, "0");
}

describe("How it's calculated — stays in step with the formulas", () => {
  it("the formulas did not change since the rules/texts were last reviewed", () => {
    const now = fingerprintOf(calcSrc, moneySrc, statusesSrc, datesSrc);
    expect(
      now,
      `A calculation source changed. Review src/shared/lib/calcRules.ts (rules AND the scheme: buildCalcScheme) and the calc.* + scheme.* texts in locales/en.ts and ka.ts so they still describe the maths, then set CALC_FINGERPRINT = "${now}".`
    ).toBe(CALC_FINGERPRINT);
  });

  it("the sample results shown in the window are the expected ones", () => {
    const by = Object.fromEntries(CALC_RULES.map((r) => [r.id, r.example()]));
    expect(by.gross).toMatchObject({ sum: "1500" });
    expect(by.net).toMatchObject({ sum: "900" });
    expect(by.myEur).toMatchObject({ sum: "182" });
    expect(by.unpaid).toMatchObject({ sum: "65" });
    expect(by.income).toMatchObject({ weekly: "35", weeks: 2, paid: 1, owed: "35", unpaid: "65", income: "30" });
    expect(by.monthly).toMatchObject({ part: "750" });
  });

  it("every rule has text in every language, with all its numbers filled in", () => {
    for (const [name, dict] of [["en", en], ["ka", ka]] as const) {
      for (const rule of CALC_RULES) {
        for (const key of [rule.title, rule.text]) {
          const out = translate({ en, ka } as never, "en", name, key, rule.example());
          expect(out, `${name}:${key}`).not.toMatch(/\{\w+\}/);
          expect(Object.keys(dict)).toContain(key);
        }
      }
    }
  });

  it("the scheme table shows the real per-client and total figures", () => {
    const sc = buildCalcScheme();
    expect(sc.rows.map((r) => r.cells)).toEqual([
      ["1000", "900", "117", "—"],
      ["500", "—", "65", "65"],
      ["300", "300", "—", "—"],
    ]);
    expect(sc.total).toEqual(["1500", "900", "182", "65"]);
  });

  it("the 'Wrong' switch really changes the totals (foundation for future toggles)", () => {
    const rows = CALC_RULES.length
      ? [
          { id: "A", periodId: "p1", customer: "A", gross: "100", net: "", city: "", status: "wrong" as const, comment: "", visitDate: null, visitDays: null, createdAt: 0, updatedAt: 0 },
        ]
      : [];
    expect(computePeriodTotals({ id: "p1" }, rows, 10).gross).toBe(0);
    expect(computePeriodTotals({ id: "p1" }, rows, 10, { excludeWrongRows: false }).gross).toBe(100);
  });
});

import type { ClientRow, Group, Period } from "../types/domain";
import type { TranslationKey } from "../../i18n";
import { computeGroupFinancials, computeMonthlyTotals, computePeriodTotals, formatMoney } from "./calc";
import type { CalcOptions } from "./calcOptions";

/**
 * The "How it's calculated" window: one entry per rule, in reading order.
 *
 * Staying in step with the maths (three layers):
 *  1. The numbers in every example are COMPUTED here by the real functions in
 *     calc.ts from fixed sample data — they cannot drift.
 *  2. calcRules.test.ts pins those example results, so a formula change that
 *     alters them fails the build.
 *  3. calcRules.test.ts fingerprints the source of calc.ts/money.ts/statuses.ts/
 *     dates.ts; any change there fails until someone reviews these rules and the
 *     calc.* texts (en + ka) and then updates CALC_FINGERPRINT below.
 *
 * `option`: the CalcOptions switch that changes this rule. The window can show
 * a small on/off switch for it once CALC_RULE_TOGGLES_ENABLED is turned on and
 * the options are stored (see calcOptions.ts) — the maths already honours them.
 */
export const CALC_FINGERPRINT = "70b8f647";

export const CALC_RULE_TOGGLES_ENABLED = false;

/** Values for {placeholders} in the window's intro line. */
export const CALC_INTRO_PARAMS = { rate: 13 };

export interface CalcRule {
  id: string;
  title: TranslationKey;
  text: TranslationKey;
  option?: keyof CalcOptions;
  example: () => Record<string, string | number>;
}

const RATE = 13;
const NOW = 0;

function row(id: string, gross: string, net: string, status: ClientRow["status"]): ClientRow {
  return { id, periodId: "p1", customer: id, gross, net, city: "", status, comment: "", visitDate: null, visitDays: null, createdAt: NOW, updatedAt: NOW };
}

/** Fixed sample: A has Gross+Net, B only Gross (not yet reconciled), C is "Wrong". */
const SAMPLE_ROWS = [row("A", "1000", "900", "done"), row("B", "500", "", "done"), row("C", "300", "300", "wrong")];

function period(id: string, from: string, to: string, paidWeeks: number): Period {
  return { id, groupId: "g1", fromDate: from, toDate: to, paidWeeks, carNumber: null, createdAt: NOW, updatedAt: NOW };
}

function group(salaryPer28Days: number): Group {
  return { id: "g1", name: "Sample", archived: false, defaultRate: RATE, defaultSalary: salaryPer28Days, currentCarNumber: null, createdAt: NOW, updatedAt: NOW };
}

const m = (n: number) => formatMoney(n);

export const CALC_RULES: CalcRule[] = [
  {
    id: "gross",
    title: "calc.gross.title",
    text: "calc.gross.text",
    example: () => {
      const t = computePeriodTotals({ id: "p1" }, SAMPLE_ROWS, RATE);
      return { a: 1000, b: 500, sum: m(t.gross) };
    },
  },
  {
    id: "net",
    title: "calc.net.title",
    text: "calc.net.text",
    example: () => ({ sum: m(computePeriodTotals({ id: "p1" }, SAMPLE_ROWS, RATE).net) }),
  },
  {
    id: "myEur",
    title: "calc.myEur.title",
    text: "calc.myEur.text",
    example: () => ({ rate: RATE, a: 900, b: 500, sum: m(computePeriodTotals({ id: "p1" }, SAMPLE_ROWS, RATE).myEur) }),
  },
  {
    id: "unpaid",
    title: "calc.unpaid.title",
    text: "calc.unpaid.text",
    example: () => ({ rate: RATE, b: 500, sum: m(computePeriodTotals({ id: "p1" }, SAMPLE_ROWS, RATE).unpaid) }),
  },
  {
    id: "wrong",
    title: "calc.wrong.title",
    text: "calc.wrong.text",
    option: "excludeWrongRows",
    example: () => ({ c: 300 }),
  },
  {
    id: "income",
    title: "calc.income.title",
    text: "calc.income.text",
    example: () => {
      const g = group(140);
      const f = computeGroupFinancials(g, [period("p1", "2026-03-02", "2026-03-15", 1)], SAMPLE_ROWS.slice(0, 2));
      return {
        salary: 140,
        weekly: m(140 / 4),
        weeks: f.grossWeeks,
        paid: f.paidWeeks,
        owed: m(f.salary),
        unpaid: m(f.unpaid),
        income: m(f.income),
      };
    },
  },
  {
    id: "monthly",
    title: "calc.monthly.title",
    text: "calc.monthly.text",
    example: () => {
      const p = period("p1", "2026-03-27", "2026-04-05", 0);
      const r = computeMonthlyTotals("2026-03", [group(0)], [p], SAMPLE_ROWS.slice(0, 2));
      return { days: 10, inMonth: 5, pct: 50, gross: 1500, part: m(r.gross) };
    },
  },
];

/* ---------- Scheme window: flow diagram + worked table ---------- */

export type SchemeTone = "info" | "success" | "accent" | "neutral";

export interface SchemeNode {
  id: string;
  title: TranslationKey;
  sub: TranslationKey;
  tone: SchemeTone;
  skipped?: boolean;
}

export interface SchemeRow {
  title: TranslationKey;
  sub: TranslationKey;
  cells: string[];
  skipped?: boolean;
}

export interface CalcScheme {
  /** Each inner array is one row of boxes; an arrow joins consecutive rows. */
  flow: SchemeNode[][];
  columns: TranslationKey[];
  rows: SchemeRow[];
  total: string[];
}

const dash = (n: number) => (n === 0 ? "—" : m(n));

/** Numbers come from the real calc functions, like the rule examples. */
export function buildCalcScheme(): CalcScheme {
  const cellsOf = (r: ClientRow, skipped: boolean): string[] => {
    const t = computePeriodTotals({ id: "p1" }, [r], RATE);
    return skipped
      ? [r.gross, r.net || "—", "—", "—"]
      : [r.gross, r.net || "—", m(t.myEur), dash(t.unpaid)];
  };
  const t = computePeriodTotals({ id: "p1" }, SAMPLE_ROWS, RATE);
  return {
    flow: [
      [
        { id: "rows", title: "scheme.rows.title", sub: "scheme.rows.sub", tone: "info" },
        { id: "wrong", title: "scheme.wrong.title", sub: "scheme.wrong.sub", tone: "neutral", skipped: true },
      ],
      [{ id: "period", title: "scheme.period.title", sub: "scheme.period.sub", tone: "success" }],
      [{ id: "group", title: "scheme.group.title", sub: "scheme.group.sub", tone: "success" }],
      [
        { id: "salary", title: "scheme.salary.title", sub: "scheme.salary.sub", tone: "accent" },
        { id: "unpaid", title: "scheme.unpaid.title", sub: "scheme.unpaid.sub", tone: "accent" },
      ],
      [{ id: "income", title: "scheme.income.title", sub: "scheme.income.sub", tone: "success" }],
    ],
    columns: ["calc.gross.title", "calc.net.title", "calc.myEur.title", "calc.unpaid.title"],
    rows: [
      { title: "scheme.clientA", sub: "scheme.note.net", cells: cellsOf(SAMPLE_ROWS[0], false) },
      { title: "scheme.clientB", sub: "scheme.note.gross", cells: cellsOf(SAMPLE_ROWS[1], false) },
      { title: "scheme.clientC", sub: "scheme.note.wrong", cells: cellsOf(SAMPLE_ROWS[2], true), skipped: true },
    ],
    total: [m(t.gross), m(t.net), m(t.myEur), m(t.unpaid)],
  };
}

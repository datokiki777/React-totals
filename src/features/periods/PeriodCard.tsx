import { useBackToClose } from "../../shared/hooks/useBackToClose";
import { useEffect, useMemo, useState } from "react";
import { useAppStore } from "../../app/store";
import { computePeriodTotals, formatMoney } from "../../shared/lib/calc";
import {
  formatPeriodDate,
  dateRangesOverlap,
  isPeriodCurrentToday,
  getPeriodWeekMismatch,
} from "../../shared/lib/dates";
import { confirmDialog, noticeDialog } from "../../shared/modal/modalStore";
import { getPeriodById, getGroupById, getRowsForPeriod } from "../../shared/lib/entityLookup";
import { ClientRowItem } from "../clients/ClientRowItem";
import { YearChip } from "../../shared/ui/YearMarks";
import styles from "./PeriodCard.module.css";
import { ChevronBadge } from "../../shared/ui/ChevronBadge";
import { useT } from "../../i18n";
import { FixedLabel } from "../../i18n/FixedLabel";

export function PeriodCard({ periodId }: { periodId: string }) {
  const t = useT();
  const period = useAppStore((s) => getPeriodById(s.periods, periodId));
  const group = useAppStore((s) => (period ? getGroupById(s.groups, period.groupId) : undefined));
  const allPeriods = useAppStore((s) => s.periods);
  const allClientRows = useAppStore((s) => s.clientRows);
  const updatePeriod = useAppStore((s) => s.updatePeriod);
  const removePeriod = useAppStore((s) => s.removePeriod);
  const addPeriod = useAppStore((s) => s.addPeriod);
  const addClientRow = useAppStore((s) => s.addClientRow);
  const confirmDestructive = useAppStore((s) => s.settings.confirmDestructiveActions);
  const expandPeriodId = useAppStore((s) => s.expandPeriodId);
  const clearExpandPeriodRequest = useAppStore((s) => s.clearExpandPeriodRequest);
  const highlightedPeriodId = useAppStore((s) => s.highlightedPeriodId);

  // Periods start collapsed by default (matching the old app), but if
  // Review/Search just navigated here for a specific row, force this
  // period open instead — otherwise the row it's trying to reveal would
  // stay hidden.
  const [collapsed, setCollapsed] = useState(() => expandPeriodId !== periodId);
  // Android Back folds an expanded card instead of leaving the app.
  useBackToClose(!collapsed, () => setCollapsed(true));
  // Manual reorder mode, toggled by the checkbox next to the group pill —
  // shows up/down move buttons on each client row while checked. Local
  // UI state only (not persisted) — turning it off just hides the
  // buttons again; whatever order the rows ended up in stays as-is,
  // since moveClientRow already persists each swap immediately.
  const [sortMode, setSortMode] = useState(false);

  useEffect(() => {
    if (expandPeriodId === periodId) {
      setCollapsed(false);
      clearExpandPeriodRequest();
    }
  }, [expandPeriodId, periodId, clearExpandPeriodRequest]);

  const rows = useMemo(
    () => getRowsForPeriod(allClientRows, periodId),
    [allClientRows, periodId]
  );

  if (!period || !group) return null;

  const totals = computePeriodTotals(period, rows, group.defaultRate);

  async function handleRemovePeriod() {
    if (
      confirmDestructive &&
      !(await confirmDialog(t("period.confirmDelete"), { danger: true }))
    ) {
      return;
    }
    removePeriod(periodId);
  }

  async function handleDateChange(field: "fromDate" | "toDate", value: string) {
    if (!period) return;
    const nextValue = value || null;
    const nextFrom = field === "fromDate" ? nextValue : period.fromDate;
    const nextTo = field === "toDate" ? nextValue : period.toDate;

    const overlapsWith = allPeriods.find(
      (p) =>
        p.id !== period.id &&
        p.groupId === period.groupId &&
        dateRangesOverlap(nextFrom, nextTo, p.fromDate, p.toDate)
    );

    if (overlapsWith) {
      const label = `${formatPeriodDate(overlapsWith.fromDate)} → ${formatPeriodDate(overlapsWith.toDate)}`;
      const proceed = await confirmDialog(t("period.overlap", { range: label }));
      if (!proceed) return;
    }

    updatePeriod(period.id, { [field]: nextValue });

    // Informational only (the change is already saved): a period should span
    // whole weeks, so say so when it does not. Shown once per change that
    // lands on an odd span, and it stays until OK is tapped.
    const mismatch = getPeriodWeekMismatch(nextFrom, nextTo);
    const before = getPeriodWeekMismatch(period.fromDate, period.toDate);
    if (mismatch && mismatch.days !== before?.days) {
      await noticeDialog(t("period.weekMismatch", { days: mismatch.days, count: mismatch.weeks, weeks: mismatch.weeks }), {
        okLabel: t("period.weekMismatch.ok"),
      });
    }
  }

  return (
    <section className={isPeriodCurrentToday(period) ? `${styles.card} ${styles.cardCurrent}` : styles.card}>
      <button
        className={isPeriodCurrentToday(period) ? styles.collapseBtnCurrent : styles.collapseBtn}
        type="button"
        data-testid="period-collapse-btn"
        onClick={() => setCollapsed((v) => !v)}
      >
        <span className={styles.collapseBtnLead}>
          <span className={styles.collapseBtnTitle}>{t("period.title")}</span>
          <span className={styles.groupTag}>{group.name}</span>
          {period.carNumber && <span className={styles.carTag}>🚗 {period.carNumber}</span>}
          <YearChip period={period} />
        </span>
        <span className={styles.meta}>
          {formatPeriodDate(period.fromDate)} → {formatPeriodDate(period.toDate)}
        </span>
        <ChevronBadge open={!collapsed} />
      </button>

      {!collapsed && (
        <>
          <div className={styles.body}>
            <h3 className={styles.sectionTitle}>{t("period.title")}</h3>

            <div className={styles.topFields}>
              <span className={styles.groupPill}>{t("period.group", { name: group.name })}</span>
              <label className={styles.sortToggle}>
                <input
                  type="checkbox"
                  checked={sortMode}
                  onChange={(e) => setSortMode(e.target.checked)}
                />
                <span>{t("period.sortClients")}</span>
              </label>
              <div className={styles.numberFieldsRow}>
                <label className={styles.narrowField}>
                  <span>{t("period.paidWeeks")}</span>
                  <input
                    type="text"
                    inputMode="numeric"
                    placeholder="0"
                    value={period.paidWeeks ?? ""}
                    onChange={(e) => {
                      const digits = e.target.value.replace(/\D/g, "");
                      updatePeriod(period.id, { paidWeeks: digits === "" ? null : Number(digits) });
                    }}
                  />
                </label>
                <label className={styles.narrowField}>
                  <span>{t("period.carNumber")}</span>
                  <input
                    type="text"
                    inputMode="numeric"
                    autoComplete="chrome-off"
                    placeholder="—"
                    value={period.carNumber ?? ""}
                    onChange={(e) => {
                      const digits = e.target.value.replace(/\D/g, "");
                      updatePeriod(period.id, { carNumber: digits || null });
                    }}
                  />
                </label>
              </div>
            </div>

            <div
              className={
                highlightedPeriodId === period.id
                  ? `${styles.dateFields} ${styles.dateFieldsHighlight}`
                  : styles.dateFields
              }
              data-period-dates={period.id}
            >
              <label className={styles.field}>
                <span>{t("period.from")}</span>
                <input
                  type="date"
                  value={period.fromDate ?? ""}
                  onChange={(e) => handleDateChange("fromDate", e.target.value)}
                />
              </label>
              <label className={styles.field}>
                <span>{t("period.to")}</span>
                <input
                  type="date"
                  value={period.toDate ?? ""}
                  onChange={(e) => handleDateChange("toDate", e.target.value)}
                />
              </label>
            </div>

            <div className={styles.actions}>
              <button className={styles.btnPrimary} type="button" onClick={() => addClientRow(period.id)}>
                <FixedLabel k="period.addClient" />
              </button>
              <button className={styles.btnDanger} type="button" onClick={handleRemovePeriod}>
                <FixedLabel k="period.remove" />
              </button>
              <button
                className={styles.btnSecondary}
                type="button"
                onClick={() => addPeriod(period.groupId)}
              >
                <FixedLabel k="period.add" />
              </button>
            </div>
          </div>

          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>{t("table.customer")}</th>
                  <th>{t("table.gross")}</th>
                  <th>{t("table.net")}</th>
                  <th>{t("table.city")}</th>
                  <th>{t("table.done")}</th>
                  <th>{t("table.actions")}</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row, index) => (
                  <ClientRowItem
                    key={row.id}
                    rowId={row.id}
                    sortMode={sortMode}
                    isFirst={index === 0}
                    isLast={index === rows.length - 1}
                  />
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <td className={styles.totalLabel}>{t("table.total")}</td>
                  <td data-testid="period-total-gross">
                    <span className="js-money">{formatMoney(totals.gross)}</span>
                  </td>
                  <td data-testid="period-total-net">
                    <span className="js-money">{formatMoney(totals.net)}</span>
                  </td>
                  <td colSpan={3}>
                    {t("money.myEur")}:{" "}
                    <b data-testid="period-total-my-eur">
                      <span className="js-money">{formatMoney(totals.myEur)}</span>
                    </b>
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </>
      )}
    </section>
  );
}

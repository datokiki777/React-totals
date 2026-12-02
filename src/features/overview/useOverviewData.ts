import { useEffect, useMemo, useState } from "react";
import { useAppStore } from "../../app/store";
import {
  computeGrandTotals,
  computeMarkedClientsCount,
  computeMonthlyTotals,
  computeStatusCounts,
} from "../../shared/lib/calc";
import {
  getAllMonthKeys,
  getDurationMonthsDays,
  getPeriodsDateRange,
} from "../../shared/lib/dates";
import type { Group } from "../../shared/types/domain";

/**
 * All the derived data behind the Overview card: which groups/periods/rows
 * are in scope (Current vs All, Active vs Archive), grand totals, status
 * counts, date range, month navigation and the commented-clients subset.
 * Pure derivation + the month cursor — the component keeps only its own
 * UI state (collapsed, status filters) and rendering.
 */
export function useOverviewData() {
  const workspace = useAppStore((s) => s.workspace);
  const activeGroupId = useAppStore((s) => s.activeGroupId);
  const allGroups = useAppStore((s) => s.groups);
  const allPeriods = useAppStore((s) => s.periods);
  const clientRows = useAppStore((s) => s.clientRows);
  const scope = useAppStore((s) => s.totalsScope);
  const setScope = useAppStore((s) => s.setTotalsScope);


  const [monthIndex, setMonthIndex] = useState<number | null>(null);

  // Groups visible in the current workspace tab (Active / Archive).
  const workspaceGroups = useMemo(
    () => allGroups.filter((g) => (workspace === "archive" ? g.archived : !g.archived)),
    [allGroups, workspace]
  );

  // Groups this Overview actually reports on: just the active one ("Current"),
  // or every group in this workspace tab ("All") — matches getGroupsByMode().
  const scopedGroups: Group[] = useMemo(() => {
    if (scope === "all") return workspaceGroups;
    const current = workspaceGroups.find((g) => g.id === activeGroupId);
    return current ? [current] : [];
  }, [scope, workspaceGroups, activeGroupId]);

  const scopedGroupIds = useMemo(() => new Set(scopedGroups.map((g) => g.id)), [scopedGroups]);

  const scopedPeriods = useMemo(
    () => allPeriods.filter((p) => scopedGroupIds.has(p.groupId)),
    [allPeriods, scopedGroupIds]
  );

  const scopedPeriodIds = useMemo(
    () => new Set(scopedPeriods.map((p) => p.id)),
    [scopedPeriods]
  );

  const scopedRows = useMemo(
    () => clientRows.filter((r) => scopedPeriodIds.has(r.periodId)),
    [clientRows, scopedPeriodIds]
  );

  // --- Grand totals (Gross / Net / My€ / Unpaid / Income) ---
  const grand = useMemo(
    () => computeGrandTotals(scopedGroups, scopedPeriods, clientRows),
    [scopedGroups, scopedPeriods, clientRows]
  );

  // --- Status badges: plain counts over the scope, NOT month-filtered
  // (this matches the old app's actual render behavior exactly). ---
  const statusCounts = useMemo(() => computeStatusCounts(scopedRows), [scopedRows]);

  // --- Date range / duration / marked-clients widget ---
  const { min, max } = useMemo(() => getPeriodsDateRange(scopedPeriods), [scopedPeriods]);
  const clientsCount = useMemo(() => computeMarkedClientsCount(scopedRows), [scopedRows]);
  const duration = min && max ? getDurationMonthsDays(min, max) : null;

  // --- Monthly stats: month navigation over the months that actually have
  // period data in this scope, defaulting to the most recent one. ---
  const monthKeys = useMemo(() => getAllMonthKeys(scopedPeriods), [scopedPeriods]);

  useEffect(() => {
    // Keep the cursor valid whenever the available months change (scope
    // switch, workspace switch, or a period's dates changing) — snap to the
    // last month, exactly like the old app's getCurrentMonthKey() default.
    setMonthIndex(monthKeys.length ? monthKeys.length - 1 : null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [monthKeys.join(",")]);

  const currentMonthKey = monthIndex !== null ? monthKeys[monthIndex] ?? null : null;

  const monthTotals = useMemo(
    () => computeMonthlyTotals(currentMonthKey, scopedGroups, scopedPeriods, clientRows),
    [currentMonthKey, scopedGroups, scopedPeriods, clientRows]
  );

  const canGoPrev = monthIndex !== null && monthIndex > 0;
  const canGoNext = monthIndex !== null && monthIndex < monthKeys.length - 1;

  const periodById = useMemo(() => new Map(scopedPeriods.map((p) => [p.id, p])), [scopedPeriods]);
  const groupById = useMemo(() => new Map(scopedGroups.map((g) => [g.id, g])), [scopedGroups]);
  const commentedRows = useMemo(
    () => scopedRows.filter((r) => r.comment.trim() !== ""),
    [scopedRows]
  );
  const commentedStatusCounts = useMemo(() => computeStatusCounts(commentedRows), [commentedRows]);

  return {
    scope,
    setScope,
    workspace,
    activeGroupId,
    scopedGroups,
    scopedPeriods,
    scopedRows,
    grand,
    statusCounts,
    min,
    max,
    clientsCount,
    duration,
    monthKeys,
    monthIndex,
    setMonthIndex,
    currentMonthKey,
    monthTotals,
    canGoPrev,
    canGoNext,
    periodById,
    groupById,
    commentedRows,
    commentedStatusCounts,
  };
}

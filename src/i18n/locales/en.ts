/**
 * English — the source of truth. Every UI string lives here under a stable
 * key; other languages are checked against this file (types + a test), so a
 * missing or mismatched translation is caught automatically.
 *
 * Key naming: `area.what` (e.g. `common.ok`, `settings.theme`). Plurals use
 * `_one` / `_other` variants and are called with `t("area.what", { count })`.
 */
export const en = {
  "common.ok": "OK",
  "common.cancel": "Cancel",
  "common.retry": "Retry",
  "app.loading": "Loading",
  "app.loadFailed.title": "⚠️ Failed to load local data",
  "app.loadFailed.hint": "Try refreshing the page. If that doesn't help, IndexedDB might be blocked by your browser (e.g. private mode).",
  "app.workspace.label": "Workspace",
  "app.workspace.active": "Active",
  "app.workspace.archive": "Archive",
  "app.mode.label": "Mode",
  "app.mode.edit": "Edit",
  "app.mode.review": "Review",
  "app.settings": "Settings",
  "app.amounts.show": "Show amounts",
  "app.amounts.hide": "Hide amounts",
  "app.footer": "Data is stored on this device (IndexedDB). Backup/restore is under the Settings tab.",
  "update.available": "🔄 A new version is available.",
  "update.update": "Update",
  "update.later": "Later",
  "update.offlineReady": "✅ App is ready for offline use.",
  "update.gotIt": "Got it",
  "error.title": "⚠️ Something went wrong",
  "error.reload": "Reload page",
  "periods.selectGroup": "Select or create a group to add a period.",
  "periods.empty": "This group has no periods yet.",
  "periods.newCustomer": "+ New Customer",
  "periods.newPeriod": "+ New period",
  "today.title": "Today",
} as const;

export type MessageKey = keyof typeof en;

/** Keys that are really plural groups (`foo_one` / `foo_other` → `foo`). */
type PluralBase<K extends string> = K extends `${infer B}_other` ? B : never;
export type PluralKey = PluralBase<MessageKey>;
export type TranslationKey = MessageKey | PluralKey;

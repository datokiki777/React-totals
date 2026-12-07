import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, cleanup, waitFor, fireEvent } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import App from "../../App";
import { useAppStore } from "../../app/store";
import {
  resetAppForTest,
  openGroupMenu,
  expandFirstPeriod,
  mockModalPrompt,
  mockModalConfirm,
  getModalOpenCount,
  resetModalOpenCount,
} from "../../test/resetAppForTest";

async function setupClientInPeriod(user: ReturnType<typeof userEvent.setup>) {
  mockModalPrompt("Visit Group");
  render(<App />);
  await screen.findByText("Select group");
  await openGroupMenu();
  await user.click(screen.getByRole("button", { name: "+ Group" }));
  await user.click(screen.getByRole("button", { name: "+ New period" }));
  await expandFirstPeriod(user);
  fireEvent.change(screen.getByLabelText("From"), { target: { value: "2026-01-01" } });
  fireEvent.change(screen.getByLabelText("To"), { target: { value: "2026-01-07" } });
  await user.click(screen.getByRole("button", { name: "+ Add client" }));
  await user.click(screen.getByRole("button", { name: "Set visit date and days" }));
}

describe("client days vs. period dates", () => {
  beforeEach(async () => {
    await resetAppForTest();
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it("stays silent when the client's days fit inside the period", async () => {
    const user = userEvent.setup();
    await setupClientInPeriod(user);
    resetModalOpenCount();

    fireEvent.change(screen.getByLabelText("Date"), { target: { value: "2026-01-03" } });
    await user.click(screen.getByRole("button", { name: "Set number of days" }));
    await user.click(screen.getByRole("button", { name: "3" })); // Jan 3-5, inside Jan 1-7

    expect(getModalOpenCount()).toBe(0);
    expect(useAppStore.getState().highlightedPeriodId).toBeNull();
  });

  it("warns when the days run past the period; 'Edit period' flashes the period dates", async () => {
    const user = userEvent.setup();
    await setupClientInPeriod(user);
    fireEvent.change(screen.getByLabelText("Date"), { target: { value: "2026-01-06" } });

    resetModalOpenCount();
    mockModalConfirm(true); // "Edit period"
    await user.click(screen.getByRole("button", { name: "Set number of days" }));
    await user.click(screen.getByRole("button", { name: "3" })); // Jan 6-8 > period end Jan 7

    expect(getModalOpenCount()).toBe(1);
    const periodId = useAppStore.getState().periods[0].id;
    await waitFor(() => expect(useAppStore.getState().highlightedPeriodId).toBe(periodId));
    // The visit panel closes so the period dates are in view.
    await waitFor(() => expect(screen.queryByLabelText("Date")).not.toBeInTheDocument());
  });

  it("'Keep as is' means keep the PERIOD as is — the out-of-range entry is discarded, never saved at all", async () => {
    const user = userEvent.setup();
    await setupClientInPeriod(user);
    fireEvent.change(screen.getByLabelText("Date"), { target: { value: "2026-01-06" } });

    mockModalConfirm(false); // "Keep as is"
    await user.click(screen.getByRole("button", { name: "Set number of days" }));
    await user.click(screen.getByRole("button", { name: "3" }));

    expect(useAppStore.getState().highlightedPeriodId).toBeNull();
    // Not 3 — the problematic value was checked BEFORE saving, so
    // declining "Edit period" means it was never written in the first
    // place, not written-then-silently-kept. It stays at the 1 day that
    // picking the date marked automatically.
    expect(useAppStore.getState().clientRows[0].visitDays).toBe(1);
  });

  it("'Edit period' DOES save the out-of-range value (that's the one being corrected for)", async () => {
    const user = userEvent.setup();
    await setupClientInPeriod(user);
    fireEvent.change(screen.getByLabelText("Date"), { target: { value: "2026-01-06" } });

    mockModalConfirm(true); // "Edit period"
    await user.click(screen.getByRole("button", { name: "Set number of days" }));
    await user.click(screen.getByRole("button", { name: "3" }));

    await waitFor(() => expect(useAppStore.getState().highlightedPeriodId).not.toBeNull());
    expect(useAppStore.getState().clientRows[0].visitDays).toBe(3);
  });

  it("picking a date marks one day automatically; a days value already chosen is kept", async () => {
    const user = userEvent.setup();
    await setupClientInPeriod(user);

    fireEvent.change(screen.getByLabelText("Date"), { target: { value: "2026-01-03" } });
    expect(useAppStore.getState().clientRows[0].visitDays).toBe(1);
    expect(screen.getByRole("button", { name: "Set number of days" })).toHaveTextContent("1");

    await user.click(screen.getByRole("button", { name: "Set number of days" }));
    await user.click(screen.getByRole("button", { name: "3" }));
    expect(useAppStore.getState().clientRows[0].visitDays).toBe(3);

    fireEvent.change(screen.getByLabelText("Date"), { target: { value: "2026-01-02" } });
    expect(useAppStore.getState().clientRows[0].visitDays).toBe(3); // not reset to 1
  });
});

describe("period not a whole number of weeks", () => {
  beforeEach(async () => {
    await resetAppForTest();
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  async function newPeriod(user: ReturnType<typeof userEvent.setup>) {
    mockModalPrompt("Weeks Group");
    render(<App />);
    await screen.findByText("Select group");
    await openGroupMenu();
    await user.click(screen.getByRole("button", { name: "+ Group" }));
    await user.click(screen.getByRole("button", { name: "+ New period" }));
    await expandFirstPeriod(user);
  }

  it("a whole-week span shows no notice", async () => {
    const user = userEvent.setup();
    await newPeriod(user);
    fireEvent.change(screen.getByLabelText("From"), { target: { value: "2026-11-04" } });
    fireEvent.change(screen.getByLabelText("To"), { target: { value: "2026-11-18" } }); // 14 days
    await new Promise((r) => setTimeout(r, 30));
    expect(screen.queryByText(/not a whole number of weeks/)).toBeNull();
  });

  it("an odd span shows a notice that has no Cancel and stays until OK is tapped", async () => {
    const user = userEvent.setup();
    await newPeriod(user);
    fireEvent.change(screen.getByLabelText("From"), { target: { value: "2026-11-04" } });
    fireEvent.change(screen.getByLabelText("To"), { target: { value: "2026-11-14" } }); // 10 days

    expect(await screen.findByText(/This period is 10 days/)).toBeInTheDocument();
    expect(screen.getByText(/counts as 2 weeks/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Cancel" })).toBeNull();

    // The change itself is already saved.
    expect(useAppStore.getState().periods[0].toDate).toBe("2026-11-14");

    // Not dismissed by pressing Escape-less outside taps — only OK closes it.
    await user.click(screen.getByRole("button", { name: "OK, got it" }));
    await waitFor(() => expect(screen.queryByText(/This period is 10 days/)).toBeNull());
  });

  it("does not repeat for a change that leaves the same odd span", async () => {
    const user = userEvent.setup();
    await newPeriod(user);
    fireEvent.change(screen.getByLabelText("From"), { target: { value: "2026-11-04" } });
    fireEvent.change(screen.getByLabelText("To"), { target: { value: "2026-11-14" } });
    await user.click(await screen.findByRole("button", { name: "OK, got it" }));
    resetModalOpenCount();
    fireEvent.change(screen.getByLabelText("To"), { target: { value: "2026-11-14" } });
    await new Promise((r) => setTimeout(r, 30));
    expect(getModalOpenCount()).toBe(0);
  });
});

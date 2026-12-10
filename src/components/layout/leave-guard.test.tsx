import { act, screen } from "@testing-library/react";
import { Activity, useState, type ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { sessionEnded, sessionStarted } from "@/store/auth-slice";
import { renderWithStore } from "@/test/render";
import { LeaveGuardProvider, useLeaveGuard, useUnsavedChanges } from "./leave-guard";

function Form({ dirty = true }: { dirty?: boolean }) {
  useUnsavedChanges(dirty);
  return <p>Form</p>;
}

function LeaveButton({ onLeave }: { onLeave: () => void }) {
  const { requestLeave } = useLeaveGuard();
  return (
    <button type="button" onClick={() => requestLeave(onLeave)}>
      Go elsewhere
    </button>
  );
}

function setup(ui: ReactNode) {
  return renderWithStore(<LeaveGuardProvider>{ui}</LeaveGuardProvider>);
}

const unload = () => {
  const event = new Event("beforeunload", { cancelable: true });
  window.dispatchEvent(event);
  return event.defaultPrevented;
};

describe("leave guard", () => {
  afterEach(() => {
    Reflect.deleteProperty(window, "navigation");
  });

  it("asks before leaving a form with unsaved changes, and leaves only when told to", async () => {
    const onLeave = vi.fn();
    const { user } = setup(
      <>
        <Form />
        <LeaveButton onLeave={onLeave} />
      </>,
    );
    await user.click(screen.getByRole("button", { name: "Go elsewhere" }));
    expect(onLeave).not.toHaveBeenCalled();
    expect(screen.getByRole("alertdialog", { name: "Leave without saving?" })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Stay here" }));
    expect(onLeave).not.toHaveBeenCalled();
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Go elsewhere" }));
    await user.click(screen.getByRole("button", { name: "Leave without saving" }));
    expect(onLeave).toHaveBeenCalledOnce();
  });

  it("leaves at once when nothing is unsaved", async () => {
    const onLeave = vi.fn();
    const { user } = setup(
      <>
        <Form dirty={false} />
        <LeaveButton onLeave={onLeave} />
      </>,
    );
    await user.click(screen.getByRole("button", { name: "Go elsewhere" }));
    expect(onLeave).toHaveBeenCalledOnce();
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
  });

  it("does not guard a form whose screen is hidden", async () => {
    function Screens() {
      const [shown, setShown] = useState(true);
      return (
        <>
          <Activity mode={shown ? "visible" : "hidden"}>
            <Form />
          </Activity>
          <button type="button" onClick={() => setShown(false)}>
            Hide
          </button>
        </>
      );
    }
    const { user } = setup(<Screens />);
    expect(unload()).toBe(true);
    await user.click(screen.getByRole("button", { name: "Hide" }));
    expect(unload()).toBe(false);
  });

  it("makes the browser ask before closing or reloading the tab", () => {
    setup(<Form />);
    expect(unload()).toBe(true);
  });

  it("never holds up the reload after another admin logged in, nor logging out", () => {
    const { store } = setup(<Form />);
    act(() => {
      store.dispatch(sessionStarted({ user: { id: "u2", email: "other@example.com" }, csrfToken: "t" }));
    });
    expect(store.getState().auth.accountChanged).toBe(true);
    expect(unload()).toBe(false);

    act(() => {
      store.dispatch(sessionEnded());
    });
    expect(unload()).toBe(false);
  });

  it("asks before the browser's Back button leaves the form", async () => {
    const navigation = Object.assign(new EventTarget(), { traverseTo: vi.fn() });
    Object.defineProperty(window, "navigation", { value: navigation, configurable: true });
    const { user } = setup(<Form />);

    const back = Object.assign(new Event("navigate", { cancelable: true }), {
      navigationType: "traverse",
      destination: { key: "entry-1" },
    });
    act(() => {
      navigation.dispatchEvent(back);
    });
    expect(back.defaultPrevented).toBe(true);

    await user.click(screen.getByRole("button", { name: "Leave without saving" }));
    expect(navigation.traverseTo).toHaveBeenCalledWith("entry-1");

    // The traversal it starts goes through.
    const again = Object.assign(new Event("navigate", { cancelable: true }), {
      navigationType: "traverse",
      destination: { key: "entry-1" },
    });
    navigation.dispatchEvent(again);
    expect(again.defaultPrevented).toBe(false);
  });

  it("leaves other navigations to the browser", () => {
    const navigation = Object.assign(new EventTarget(), { traverseTo: vi.fn() });
    Object.defineProperty(window, "navigation", { value: navigation, configurable: true });
    setup(<Form />);
    const reload = Object.assign(new Event("navigate", { cancelable: true }), {
      navigationType: "reload",
      destination: { key: "x" },
    });
    navigation.dispatchEvent(reload);
    expect(reload.defaultPrevented).toBe(false);
  });
});

import { describe, expect, it } from "vitest";
import { authSlice, sessionEnded, sessionStarted } from "./auth-slice";

const reduce = authSlice.reducer;
const session = (id: string) => ({ user: { id, email: `${id}@example.com` }, csrfToken: `token-${id}` });

describe("authSlice", () => {
  it("notices when a new session belongs to a different admin", () => {
    const first = reduce(undefined, sessionStarted(session("u1")));
    expect(first.accountChanged).toBe(false);

    expect(reduce(first, sessionStarted(session("u1"))).accountChanged).toBe(false);
    expect(reduce(first, sessionStarted(session("u2"))).accountChanged).toBe(true);
  });

  it("does not count logging in after logging out as a change", () => {
    const out = reduce(reduce(undefined, sessionStarted(session("u1"))), sessionEnded());
    expect(reduce(out, sessionStarted(session("u2"))).accountChanged).toBe(false);
  });
});

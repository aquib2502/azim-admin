import { setupServer } from "msw/node";

/** One MSW server for every test file; add handlers per test with `server.use(...)`. */
export const server = setupServer();

/** Absolute URL of an API path, as the app requests it under jsdom. */
export const api = (path: string) => `${window.location.origin}/api/v1${path}`;

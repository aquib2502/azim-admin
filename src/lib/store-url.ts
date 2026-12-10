/** Where the website can be seen. Set NEXT_PUBLIC_STORE_URL when the app is built. */
export const STORE_URL = (process.env.NEXT_PUBLIC_STORE_URL || "http://localhost:3000").replace(/\/+$/, "");

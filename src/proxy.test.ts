import { unstable_doesMiddlewareMatch } from "next/experimental/testing/server";
import { describe, expect, it } from "vitest";
import nextConfig from "../next.config";
import { config } from "./proxy";

const runs = (url: string) => unstable_doesMiddlewareMatch({ config, nextConfig, url });

describe("proxy matcher", () => {
  it.each(["/", "/products", "/products/new", "/products/p1/edit", "/inventory?low=1", "/login-help", "/loginx"])(
    "guards the panel page %s",
    (url) => {
      expect(runs(url)).toBe(true);
    },
  );

  it.each([
    "/login",
    "/login/",
    "/login?next=%2Fproducts",
    "/api/v1/admin/auth/me",
    "/media/a.jpg",
    "/_next/static/chunks/main.js",
    "/icon.svg",
    "/favicon.ico",
  ])("leaves %s alone", (url) => {
    expect(runs(url)).toBe(false);
  });
});

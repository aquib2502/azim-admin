import { describe, expect, it } from "vitest";
import { passwordSchema, settingsSchema, toSettings, toSettingsValues, whatsappDigits } from "./settings-values";

const saved = {
  shopName: "Shop",
  tagline: "",
  phone: "",
  whatsappNumber: "917021087387",
  address: "",
  openingHours: "",
  footerBlurb: "",
  defaultLowStockThreshold: 3,
};

describe("whatsappDigits", () => {
  it.each([
    ["70210 87387", "917021087387"],
    ["+91 70210-87387", "917021087387"],
    ["07021087387", "917021087387"],
    ["0091 70210 87387", "917021087387"],
    ["(+971) 50.123.4567", "971501234567"],
  ])("stores %s as %s", (typed, digits) => expect(whatsappDigits(typed)).toEqual({ digits }));

  it.each(["", "12345", "0123456789", "1234567890123456", "70210x87387"])("refuses %j", (typed) =>
    expect(whatsappDigits(typed)).toHaveProperty("error"),
  );
});

describe("shop details", () => {
  it("round-trips the saved settings", () => {
    expect(toSettings(settingsSchema.parse(toSettingsValues(saved)))).toEqual(saved);
  });

  it("requires a shop name and a whole low-stock figure of 0 or more", () => {
    const paths = (changes: object) =>
      settingsSchema.safeParse({ ...toSettingsValues(saved), ...changes }).error?.issues.map((issue) => issue.path.join("."));
    expect(paths({ shopName: "  " })).toEqual(["shopName"]);
    for (const bad of ["", "-1", "2.5", "99999999999"]) expect(paths({ defaultLowStockThreshold: bad })).toEqual(["defaultLowStockThreshold"]);
  });
});

describe("password", () => {
  const paths = (values: object) => passwordSchema.safeParse(values).error?.issues.map((issue) => issue.path.join("."));

  it("needs 12 characters, typed twice", () => {
    expect(paths({ currentPassword: "x", newPassword: "short", confirm: "short" })).toEqual(["newPassword"]);
    expect(paths({ currentPassword: "x", newPassword: "a".repeat(12), confirm: "b".repeat(12) })).toEqual(["confirm"]);
    expect(paths({ currentPassword: "", newPassword: "a".repeat(12), confirm: "a".repeat(12) })).toEqual(["currentPassword"]);
  });
});

import { describe, expect, it } from "vitest";
import { hasLocalePrefix, localizeHref } from "./links";

describe("localizeHref", () => {
  it("prefixes course links with the page locale", () => {
    expect(localizeHref("/crypto/m/i/", "ro")).toBe("/ro/crypto/m/i/");
    expect(localizeHref("/crypto/m/i/#step-2", "ru")).toBe("/ru/crypto/m/i/#step-2");
  });
  it("leaves global routes, anchors and external links alone", () => {
    expect(localizeHref("/about/", "ro")).toBe("/about/");
    expect(localizeHref("/about", "ro")).toBe("/about");
    expect(localizeHref("/", "ro")).toBe("/");
    expect(localizeHref("#x", "ro")).toBe("#x");
    expect(localizeHref("https://example.com/a", "ro")).toBe("https://example.com/a");
    expect(localizeHref("//cdn.example.com/a", "ro")).toBe("//cdn.example.com/a");
  });
});

describe("hasLocalePrefix", () => {
  it("detects /ro/ and /ru/ prefixes only", () => {
    expect(hasLocalePrefix("/ro/crypto/")).toBe(true);
    expect(hasLocalePrefix("/ru")).toBe(true);
    expect(hasLocalePrefix("/rounds/")).toBe(false);
    expect(hasLocalePrefix("/crypto/ro/")).toBe(false);
  });
});

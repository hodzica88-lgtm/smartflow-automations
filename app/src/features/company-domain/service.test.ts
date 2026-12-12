import { describe, expect, it } from "vitest";

import { getCompanyDomainKey, normalizeCompanyDomain } from "./service";

describe("company domain normalization", () => {
  it("normalizes https, www, paths, query strings and fragments to the registrable domain", () => {
    expect(normalizeCompanyDomain("HTTPS://WWW.Example.co.uk/path?ref=1#section").normalized).toBe("example.co.uk");
    expect(normalizeCompanyDomain("https://sub.example.com/page").normalized).toBe("example.com");
    expect(normalizeCompanyDomain("example.com").normalized).toBe("example.com");
  });

  it("rejects invalid or local domains without a public suffix", () => {
    expect(normalizeCompanyDomain("localhost").isValid).toBe(false);
    expect(normalizeCompanyDomain("https://127.0.0.1").isValid).toBe(false);
    expect(normalizeCompanyDomain("not-a-domain").isValid).toBe(false);
    expect(getCompanyDomainKey("not-a-domain")).toBeNull();
  });
});

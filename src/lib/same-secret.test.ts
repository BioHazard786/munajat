import { describe, expect, it } from "bun:test";

import { sameSecret } from "./same-secret";

describe("comparing secrets", () => {
  it("accepts only an exact match", () => {
    expect(sameSecret("a-long-secret", "a-long-secret")).toBeTruthy();
    expect(sameSecret("a-long-secreT", "a-long-secret")).toBeFalsy();
  });

  it("rejects a guess of another length instead of failing", () => {
    expect(sameSecret("", "a-long-secret")).toBeFalsy();
    expect(sameSecret("a-long-secret-and-more", "a-long-secret")).toBeFalsy();
  });
});

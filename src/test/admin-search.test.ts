import { describe, expect, it } from "vitest";
import { sanitizeAdminSearch } from "@/lib/admin-search";

describe("sanitizeAdminSearch", () => {
  it("normalizes whitespace and strips PostgREST and SQL pattern operators", () => {
    expect(sanitizeAdminSearch('  template%,_(pro) "test"  ')).toBe("template pro test");
  });

  it("caps long searches and returns an empty value for only unsafe characters", () => {
    expect(sanitizeAdminSearch("x".repeat(150))).toHaveLength(120);
    expect(sanitizeAdminSearch("%_()*")).toBe("");
  });
});

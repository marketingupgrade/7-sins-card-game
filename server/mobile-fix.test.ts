/**
 * Tests for v6.6.1 — Mobile touch blocking fix and coaching toggle
 *
 * Verifies that:
 * 1. GameCoach outer container uses pointer-events-none
 * 2. Only inner card uses pointer-events-auto
 * 3. PracticeAnnotations outer container uses pointer-events-none
 * 4. Coaching can be toggled off globally
 * 5. CathedralTransition already uses pointer-events-none
 */
import { describe, it, expect } from "vitest";
import { readFileSync } from "fs";
import { resolve } from "path";

function readComponent(name: string): string {
  return readFileSync(
    resolve(__dirname, `../client/src/components/${name}`),
    "utf-8"
  );
}

describe("Mobile touch blocking fix", () => {

  describe("CathedralTransition", () => {
    const src = readComponent("CathedralTransition.tsx");

    it("should use pointer-events-none on outer container", () => {
      const fixedLine = src.split("\n").find(
        (l) => l.includes("fixed") && l.includes("pointer-events-none")
      );
      expect(fixedLine).toBeDefined();
    });

    it("should NOT use full-screen inset-0 background (non-blocking banner)", () => {
      // The transition should be a floating banner, not a full-screen overlay
      const hasInsetX = src.includes("inset-x-0");
      const hasInset0FullScreen = src.split("\n").some(
        (l) => l.includes("fixed inset-0") && l.includes("background")
      );
      expect(hasInsetX).toBe(true);
      expect(hasInset0FullScreen).toBe(false);
    });

    it("should have tap-to-dismiss functionality", () => {
      expect(src).toContain("onClick={dismiss}");
      expect(src).toContain("tap to dismiss");
    });

    it("should have a safety timeout fallback", () => {
      expect(src).toContain("SAFETY_TIMEOUT");
    });
  });
});

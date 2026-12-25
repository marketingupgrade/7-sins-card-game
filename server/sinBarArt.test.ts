import { existsSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { sinBarArt } from "../client/src/components/SinBar";
import type { SinName } from "../client/src/lib/sinColors";

const SINS: SinName[] = ["wrath", "greed", "envy", "pride", "lust", "gluttony", "sloth"];
const DIR = path.resolve(__dirname, "../client/src/assets/sin-bars");

describe("painted compound bars", () => {
  it("has a painting and a glow for every sin and stage", () => {
    for (const sin of SINS) for (const stage of ["a", "b", "c"]) for (const part of ["", "-glow"]) {
      expect(existsSync(path.join(DIR, `${sin}-${stage}${part}.webp`)), `${sin}-${stage}${part}`).toBe(true);
    }
  });

  it("always covers the bar, so the top of the painting is the value", () => {
    for (const sin of SINS) for (const w of [14, 18, 24, 36]) for (let h = 5; h <= 96; h++) {
      expect(sinBarArt(sin, w, h).artHeight).toBeGreaterThanOrEqual(h);
    }
  });

  it("only grows to a bigger painting as the value grows", () => {
    for (const sin of SINS) {
      let last = "a";
      for (let h = 5; h <= 96; h++) {
        const { stage } = sinBarArt(sin, 36, h);
        expect(stage >= last).toBe(true);
        last = stage;
      }
      expect(last).toBe("c");
    }
  });
});

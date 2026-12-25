/**
 * Icons must keep loading. Sixteen of them once lived on a CDN that began
 * refusing every request, which left broken images in the lobby and beyond.
 */
import { describe, it, expect } from "vitest";
import { existsSync, readFileSync, readdirSync } from "fs";
import { join, resolve } from "path";
import { ICON_URLS } from "../client/src/lib/assetUrls";
import { SIN_ARCHETYPE_ICONS } from "../client/src/lib/iconUtils";

const ROOT = resolve(__dirname, "..");
const onDisk = (url: string) => existsSync(join(ROOT, "client/public", url));

describe("Icons", () => {
  it.each(Object.entries(ICON_URLS))("%s has a source that works", (_name, url) => {
    expect(url).not.toContain("manuscdn.com");
    if (url.startsWith("/")) expect(onDisk(url)).toBe(true);
  });

  it("every sin has its own icon", () => {
    expect(new Set(Object.values(SIN_ARCHETYPE_ICONS)).size).toBe(7);
  });

  it("every /icons/ path in the client exists", () => {
    const src = join(ROOT, "client/src");
    const paths = (readdirSync(src, { recursive: true }) as string[])
      .filter((f) => /\.tsx?$/.test(f))
      .flatMap((f) => readFileSync(join(src, f), "utf8").match(/(?<=["'])\/icons\/[\w-]+\.\w+/g) ?? []);
    expect(paths.length).toBeGreaterThan(0);
    expect(paths.filter((p) => !onDisk(p))).toEqual([]);
  });
});

import type { Request, Response } from "express";
import { describe, expect, it, vi } from "vitest";
import capacitorConfig from "../capacitor.config";
import { APP_ORIGINS, appCors } from "./appCors";

function call(method: string, origin?: string) {
  const headers: Record<string, string> = {};
  const end = vi.fn();
  const res = {
    vary: vi.fn(),
    setHeader: (k: string, v: string) => { headers[k] = v; },
    status: (code: number) => { headers.status = String(code); return { end }; },
  } as unknown as Response;
  const next = vi.fn();
  appCors({ method, headers: { origin } } as unknown as Request, res, next);
  return { headers, next, end };
}

describe("appCors", () => {
  it("lets both apps read the API, without cookies", () => {
    for (const origin of APP_ORIGINS) {
      const { headers, next } = call("POST", origin);
      expect(headers["Access-Control-Allow-Origin"]).toBe(origin);
      expect(headers["Access-Control-Allow-Credentials"]).toBeUndefined();
      expect(next).toHaveBeenCalledOnce();
    }
  });

  it("answers the preflight itself", () => {
    const { headers, next, end } = call("OPTIONS", APP_ORIGINS[0]);
    expect(headers.status).toBe("204");
    expect(headers["Access-Control-Allow-Headers"]).toContain("Content-Type");
    expect(end).toHaveBeenCalledOnce();
    expect(next).not.toHaveBeenCalled();
  });

  it("gives other sites nothing", () => {
    for (const origin of ["https://evil.example", "https://localhost.evil.example", "http://localhost", undefined]) {
      expect(call("POST", origin).headers).toEqual({});
    }
  });

  it("matches the origins the apps really use: Capacitor's defaults", () => {
    expect(capacitorConfig.server).toBeUndefined();
  });
});

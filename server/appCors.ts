/**
 * The iOS and Android apps load their pages from the device, so their calls
 * to this API come from another origin. Allow exactly those two, and without
 * cookies: the apps prove who someone is with a Supabase token in the request.
 */
import type { NextFunction, Request, Response } from "express";

/** Capacitor's fixed origins: iOS, then Android. */
export const APP_ORIGINS = ["capacitor://localhost", "https://localhost"];

export function appCors(req: Request, res: Response, next: NextFunction) {
  res.vary("Origin");
  const origin = req.headers.origin;
  if (!origin || !APP_ORIGINS.includes(origin)) return next();
  res.setHeader("Access-Control-Allow-Origin", origin);
  if (req.method !== "OPTIONS") return next();
  res.setHeader("Access-Control-Allow-Methods", "GET, POST");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, trpc-accept, trpc-batch-mode");
  res.setHeader("Access-Control-Max-Age", "86400");
  res.status(204).end();
}

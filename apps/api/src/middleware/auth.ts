import { parseCookie } from "cookie";
import type { Request, RequestHandler } from "express";
import { env } from "../env";
import { AppError } from "./error-handler";

export const sessionCookie = "ieee_zc_session";

export function readSessionToken(req: Request) {
  return parseCookie(req.headers.cookie ?? "")[sessionCookie];
}

export const requireTrustedOrigin: RequestHandler = (req, _res, next) => {
  // Browsers set Origin themselves, so another site cannot forge the allowed origin.
  if (req.get("Origin") !== env.AUTH_ORIGIN) {
    return next(new AppError(403, "INVALID_ORIGIN", "Send the request from the configured app origin."));
  }
  next();
};

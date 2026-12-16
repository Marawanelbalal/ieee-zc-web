import { loginSchema } from "@ieee-zc/shared";
import { parseCookie } from "cookie";
import { Router, type CookieOptions } from "express";
import { rateLimit } from "express-rate-limit";
import { env } from "../../env";
import { AppError } from "../../middleware/error-handler";
import { findSessionActor, signIn, signOut } from "./auth.service";

export const authRoutes = Router();
const sessionCookie = "ieee_zc_session";
const cookieOptions: CookieOptions = {
  httpOnly: true,
  sameSite: "lax",
  secure: env.AUTH_ORIGIN.startsWith("https:"),
  path: "/api",
};

// ponytail: The default limiter store is local to this API process. Use a shared store before running multiple replicas.
const loginLimit = rateLimit({
  windowMs: 15 * 60 * 1_000,
  limit: 10,
  skipSuccessfulRequests: true,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  handler: (_req, _res, next) => next(new AppError(429, "LOGIN_RATE_LIMITED", "Too many sign-in attempts. Try again later.")),
});

authRoutes.use((req, res, next) => {
  res.set("Cache-Control", "no-store");
  // Browsers set Origin themselves, so another site cannot forge the allowed origin.
  if (req.method === "POST" && req.get("Origin") !== env.AUTH_ORIGIN) {
    return next(new AppError(403, "INVALID_ORIGIN", "Send the request from the configured app origin."));
  }
  next();
});

authRoutes.post("/login", loginLimit, async (req, res) => {
  const credentials = loginSchema.safeParse(req.body);
  if (!credentials.success) throw new AppError(400, "INVALID_LOGIN", "Provide a valid email and password.");

  const { token, expiresAt } = await signIn(credentials.data);
  res.cookie(sessionCookie, token, { ...cookieOptions, expires: expiresAt }).sendStatus(204);
});

authRoutes.post("/logout", async (req, res) => {
  await signOut(parseCookie(req.headers.cookie ?? "")[sessionCookie]);
  res.clearCookie(sessionCookie, cookieOptions).sendStatus(204);
});

authRoutes.get("/me", async (req, res) => {
  const actor = await findSessionActor(parseCookie(req.headers.cookie ?? "")[sessionCookie]);
  if (!actor) throw new AppError(401, "INVALID_SESSION", "Sign in to continue.");
  res.json(actor);
});

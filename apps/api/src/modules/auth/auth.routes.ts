import { loginSchema } from "@ieee-zc/shared";
import { Router, type CookieOptions } from "express";
import { rateLimit } from "express-rate-limit";
import { env } from "../../env";
import { readSessionToken, requireTrustedOrigin, sessionCookie } from "../../middleware/auth";
import { AppError } from "../../middleware/error-handler";
import { requireSessionActor, signIn, signOut } from "./auth.service";

export const authRoutes = Router();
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

authRoutes.use((_req, res, next) => {
  res.set("Cache-Control", "no-store");
  next();
});

authRoutes.post("/login", requireTrustedOrigin, loginLimit, async (req, res) => {
  const credentials = loginSchema.safeParse(req.body);
  if (!credentials.success) throw new AppError(400, "INVALID_LOGIN", "Provide a valid email and password.");

  const { token, expiresAt } = await signIn(credentials.data);
  res.cookie(sessionCookie, token, { ...cookieOptions, expires: expiresAt }).sendStatus(204);
});

authRoutes.post("/logout", requireTrustedOrigin, async (req, res) => {
  await signOut(readSessionToken(req));
  res.clearCookie(sessionCookie, cookieOptions).sendStatus(204);
});

authRoutes.get("/me", async (req, res) => {
  res.json(await requireSessionActor(readSessionToken(req)));
});

import type { Health } from "@ieee-zc/shared";
import { Router } from "express";
import { checkReadiness } from "./health.service";

export const healthRoutes = Router();
const ok: Health = { status: "ok" };

healthRoutes.use((_req, res, next) => {
  res.set("Cache-Control", "no-store");
  next();
});

healthRoutes.get("/live", (_req, res) => {
  res.json(ok);
});

healthRoutes.get("/ready", async (_req, res) => {
  await checkReadiness();
  res.json(ok);
});

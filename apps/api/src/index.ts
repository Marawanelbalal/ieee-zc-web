import express from "express";
import type { Health } from "@ieee-zc/shared";
import { applyMigrations } from "./db/migrations";
import { env } from "./env";
import { AppError, errorHandler } from "./middleware/error-handler";
import { routes } from "./routes";

const app = express();
app.use(express.json());

app.get("/health", (_req, res) => {
  const body: Health = { status: "ok" };
  res.json(body);
});

app.use("/api", routes);
app.use((_req, _res, next) => next(new AppError(404, "NOT_FOUND", "Route not found.")));
app.use(errorHandler);

await applyMigrations();
app.listen(env.API_PORT, () => console.log(`API listening on http://localhost:${env.API_PORT}`));

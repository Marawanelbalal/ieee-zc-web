import { Router } from "express";
import { committeeRoutes } from "./modules/committees/committees.routes";
import { healthRoutes } from "./modules/health/health.routes";

export const routes = Router();

routes.use("/health", healthRoutes);
routes.use("/committees", committeeRoutes);

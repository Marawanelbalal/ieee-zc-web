import { Router } from "express";
import { authRoutes } from "./modules/auth/auth.routes";
import { committeeRoutes } from "./modules/committees/committees.routes";
import { healthRoutes } from "./modules/health/health.routes";

export const routes = Router();

routes.use("/health", healthRoutes);
routes.use("/auth", authRoutes);
routes.use("/committees", committeeRoutes);

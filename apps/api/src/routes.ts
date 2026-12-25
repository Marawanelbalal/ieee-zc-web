import { Router } from "express";
import { assignmentAdminRoutes } from "./modules/assignments/assignments.routes";
import { authRoutes } from "./modules/auth/auth.routes";
import { committeeRoutes } from "./modules/committees/committees.routes";
import { eventRoutes } from "./modules/events/events.routes";
import { healthRoutes } from "./modules/health/health.routes";

export const routes = Router();

routes.use("/health", healthRoutes);
routes.use("/auth", authRoutes);
routes.use("/committees", committeeRoutes);
routes.use("/events", eventRoutes);
routes.use("/admin/assignments", assignmentAdminRoutes);

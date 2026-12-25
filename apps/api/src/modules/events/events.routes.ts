import { eventIdSchema, eventListQuerySchema } from "@ieee-zc/shared";
import { Router } from "express";
import { AppError } from "../../middleware/error-handler";
import { getPublicEvent, listPublicEvents } from "./events.service";

export const eventRoutes = Router();

// GET /api/events?when=upcoming|past&q=&year=&type=&committeeId=&page=&pageSize=
eventRoutes.get("/", async (req, res) => {
  const query = eventListQuerySchema.safeParse(req.query);
  if (!query.success) {
    throw new AppError(400, "INVALID_EVENT_QUERY", "Check when, q, year, type, committeeId, page and pageSize.");
  }
  res.json(await listPublicEvents(query.data));
});

// GET /api/events/:eventId (a standalone event, an edition, or a series with its editions)
eventRoutes.get("/:eventId", async (req, res) => {
  const eventId = eventIdSchema.safeParse(req.params.eventId);
  if (!eventId.success) throw new AppError(400, "INVALID_EVENT_ID", "Event ID must be a UUID.");
  res.json(await getPublicEvent(eventId.data));
});

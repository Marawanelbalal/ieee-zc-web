import { applyMigrations } from "./migrations";

await applyMigrations();
console.log("Database migrations are up to date.");

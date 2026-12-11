import { stdin } from "node:process";
import { bootstrapAccountSchema } from "@ieee-zc/shared";
import { db } from "../../db/client";
import { applyMigrations } from "../../db/migrations";
import { AppError } from "../../middleware/error-handler";
import { bootstrapAccount } from "./auth.service";

try {
  if (stdin.isTTY) throw new AppError(400, "MISSING_INPUT", "Pipe JSON with an email and password on stdin. See README.md.");
  stdin.setEncoding("utf8");
  let input = "";
  for await (const chunk of stdin) {
    input += chunk;
    if (input.length > 4_096) throw new AppError(400, "INPUT_TOO_LARGE", "Bootstrap input is too large.");
  }

  const credentials = bootstrapAccountSchema.safeParse(JSON.parse(input));
  if (!credentials.success) throw new AppError(400, "INVALID_ACCOUNT", "Provide a valid email and a password of 12 to 128 characters.");
  await applyMigrations();
  await bootstrapAccount(credentials.data);
  console.log("First account created.");
} catch (error) {
  console.error(error instanceof AppError ? error.message : "Could not create the first account. Check the input and database connection.");
  process.exitCode = 1;
} finally {
  await db.$client.end();
}

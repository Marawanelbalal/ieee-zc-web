import { existsSync } from "node:fs";
import { loadEnvFile } from "node:process";
import { fileURLToPath } from "node:url";
import { z } from "zod";

const file = fileURLToPath(new URL("../../../.env", import.meta.url));
if (existsSync(file)) loadEnvFile(file);

const result = z.object({
  API_PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  DATABASE_URL: z.url({ protocol: /^postgres(?:ql)?$/ }),
  AUTH_ORIGIN: z.url({ protocol: /^https?$/ })
    .refine((value) => URL.parse(value)?.origin === value)
    .default("http://localhost:5173"),
}).safeParse(process.env);

if (!result.success) {
  const keys = result.error.issues.map((issue) => issue.path.join(".")).join(", ");
  throw new Error(`Missing or invalid environment variables: ${keys}. Check the root .env file.`);
}

export const env = result.data;

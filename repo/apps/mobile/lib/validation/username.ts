import { z } from "zod";

import { USERNAME_MAX_CHARS, USERNAME_MIN_CHARS } from "@jora/backend/convex/lib/config";

// Same rules as apps/web/lib/validation/auth.ts and convex/users.ts.
export const usernameSchema = z
  .string()
  .min(USERNAME_MIN_CHARS, `Use at least ${USERNAME_MIN_CHARS} characters.`)
  .max(USERNAME_MAX_CHARS, `Use ${USERNAME_MAX_CHARS} characters or fewer.`)
  .regex(/^[A-Za-z0-9_]*$/, "Use only letters, digits or _.");

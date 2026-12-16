import { z } from "zod";

/** Mirrors the server's password policy. */
export const passwordRule = z
  .string()
  .min(8, "At least 8 characters")
  .regex(/[a-z]/, "Needs a lowercase letter")
  .regex(/[A-Z]/, "Needs an uppercase letter")
  .regex(/[0-9]/, "Needs a number");

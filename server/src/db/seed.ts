/**
 * Base seeder: creates the system administrator account.
 *
 * This is the only account created automatically. The admin then logs in and
 * creates Staff and Viewer accounts from Setup → Users.
 *
 * Safe to re-run: if the admin already exists, nothing changes (and the
 * password in .env is not needed or checked).
 * Usage: pnpm db:seed
 */
import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { env } from "../config/env.js";
import { db, pool } from "./index.js";
import { users } from "./schema.js";

const email = env.SEED_ADMIN_EMAIL?.toLowerCase();
const password = env.SEED_ADMIN_PASSWORD;
const name = env.SEED_ADMIN_NAME;

if (!email) {
  console.error("SEED_ADMIN_EMAIL must be set in server/.env");
  process.exit(1);
}

const [existing] = await db.select({ id: users.id }).from(users).where(eq(users.email, email));

if (existing) {
  console.log(`Admin account ${email} already exists, nothing to do.`);
} else {
  if (!password) {
    console.error("SEED_ADMIN_PASSWORD must be set in server/.env to create the admin account");
    await pool.end();
    process.exit(1);
  }
  // Same policy the API enforces for every other account.
  if (!(password.length >= 8 && /[a-z]/.test(password) && /[A-Z]/.test(password) && /[0-9]/.test(password))) {
    console.error("SEED_ADMIN_PASSWORD must be 8+ characters with an uppercase letter, a lowercase letter and a number");
    await pool.end();
    process.exit(1);
  }
  await db.insert(users).values({
    name,
    email,
    role: "admin",
    passwordHash: await bcrypt.hash(password, 12),
  });
  console.log(`Created admin account: ${email}`);
  console.log("Log in, change the password, then create Staff/Viewer accounts under Setup → Users.");
}

await pool.end();

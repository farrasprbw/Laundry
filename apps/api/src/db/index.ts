import { drizzle } from "drizzle-orm/node-postgres";
import { sql } from "drizzle-orm";
import pg from "pg";
import { env } from "../env.js";
import * as schema from "./schema.js";

// Fix for pg 8.x warning: "The SSL modes 'prefer', 'require', and 'verify-ca' are treated as aliases for 'verify-full'"
const connectionString = env.DATABASE_URL.includes("sslmode=require")
  ? env.DATABASE_URL.replace("sslmode=require", "sslmode=require&uselibpqcompat=true")
  : env.DATABASE_URL;

const pool = new pg.Pool({
  connectionString,
});

export const db = drizzle(pool, { schema });
export type Database = typeof db;

let categoryMinQuantityColumnPromise: Promise<void> | null = null;

/**
 * Idempotent production guard for categories.min_quantity. The API runs
 * serverless without a migration step, so ensure the column exists once
 * per process before routes query categories. A failed attempt is not
 * cached, so the next request retries.
 */
export function ensureCategoryMinQuantityColumn(): Promise<void> {
  if (!categoryMinQuantityColumnPromise) {
    categoryMinQuantityColumnPromise = db
      .execute(
        sql`ALTER TABLE categories ADD COLUMN IF NOT EXISTS min_quantity numeric(10,2) NOT NULL DEFAULT 0`
      )
      .then(() => undefined)
      .catch((err) => {
        categoryMinQuantityColumnPromise = null;
        throw err;
      });
  }
  return categoryMinQuantityColumnPromise;
}

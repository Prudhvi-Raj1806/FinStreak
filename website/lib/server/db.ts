import { neon } from "@neondatabase/serverless";

// Neon connection string, kept in server env only (DATABASE_URL). Never sent to
// the browser or bundled into the mobile app.
export function db() {
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error("DATABASE_URL is not set");
  }
  return neon(url);
}

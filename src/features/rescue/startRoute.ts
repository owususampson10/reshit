import { findOpenEpisode, type Database, type Duty } from "@/db/repositories";

/**
 * Where Now's Start now leads. An attempt with an active or started step goes
 * back to Action mode, because its barrier can't change any more.
 */
export function startRoute(db: Database, duty: Duty): "/barrier" | "/action" {
  const state = findOpenEpisode(db, duty)?.state;
  return state === "ACTIVE" || state === "STARTED" ? "/action" : "/barrier";
}

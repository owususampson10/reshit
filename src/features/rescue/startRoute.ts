import { findOpenEpisode, type Database, type Duty } from "@/db/repositories";

/**
 * Where Now's Start now leads. An attempt already started goes back to its
 * step, because the barrier can't change once it's active. Task 17 sends it
 * to Action mode instead.
 */
export function startRoute(db: Database, duty: Duty): "/barrier" | "/first-action" {
  const open = findOpenEpisode(db, duty);
  return open?.state === "ACTIVE" ? "/first-action" : "/barrier";
}

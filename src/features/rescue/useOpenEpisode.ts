import { useState } from "react";

import { useDb } from "@/db/provider";
import { findOpenEpisode, type Duty, type Episode } from "@/db/repositories";

/** The duty's attempt in progress, if any. Flow screens are built fresh each visit. */
export function useOpenEpisode(duty: Duty | null) {
  const db = useDb();
  const [episode, setEpisode] = useState<Episode | null>(() =>
    duty ? (findOpenEpisode(db, duty) ?? null) : null,
  );
  return [episode, setEpisode] as const;
}

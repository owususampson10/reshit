import { randomUUID } from "expo-crypto";

import { useDb } from "@/db/provider";
import type { Ctx } from "@/domain/usecases";

import { useProfile } from "./ProfileProvider";

/** What every use-case needs. Null before the guest has started. */
export function useCtx(): Ctx | null {
  const db = useDb();
  const { ownerId } = useProfile();
  if (!ownerId) return null;
  return { db, ownerId, now: () => new Date(), newId: randomUUID };
}

import { randomUUID } from "expo-crypto";
import {
  createContext,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";

import { useDb } from "@/db/provider";
import { findGuest, startAsGuest } from "@/domain/guest";

type Profile = {
  /** Null until the user starts. */
  ownerId: string | null;
  /** Throws if the guest can't be saved. */
  start: () => void;
};

const ProfileContext = createContext<Profile | null>(null);

export function useProfile(): Profile {
  const profile = useContext(ProfileContext);
  if (!profile) throw new Error("useProfile needs a ProfileProvider above it");
  return profile;
}

export function ProfileProvider({ children }: { children: ReactNode }) {
  const db = useDb();
  const [ownerId, setOwnerId] = useState(() => findGuest(db));

  const value = useMemo(
    () => ({
      ownerId,
      start: () =>
        setOwnerId(
          startAsGuest({ db, now: () => new Date(), newId: randomUUID }),
        ),
    }),
    [db, ownerId],
  );
  return <ProfileContext value={value}>{children}</ProfileContext>;
}

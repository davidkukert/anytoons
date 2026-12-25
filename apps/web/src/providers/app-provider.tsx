"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import type { AuthUserDTO, ProfileDTO } from "@anytoons/shared";
import { apiFetch, getStoredProfileId, setStoredProfileId } from "@/lib/api";
import { authClient } from "@/lib/auth-client";

interface AppContextValue {
  user: AuthUserDTO | null;
  isAuthLoading: boolean;
  profiles: ProfileDTO[];
  activeProfile: ProfileDTO | null;
  selectProfile: (profileId: string) => void;
  refreshProfiles: () => Promise<void>;
  refreshSession: () => Promise<void>;
  signOut: () => Promise<void>;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const { data: sessionData, isPending, refetch } = authClient.useSession();
  const [profiles, setProfiles] = useState<ProfileDTO[]>([]);
  const [activeProfileId, setActiveProfileId] = useState<string | null>(null);

  const user: AuthUserDTO | null = sessionData?.user
    ? {
        id: sessionData.user.id,
        name: sessionData.user.name,
        email: sessionData.user.email,
        image: sessionData.user.image,
        role:
          (sessionData.user as { role?: string }).role === "admin"
            ? "admin"
            : "user",
      }
    : null;

  const refreshProfiles = useCallback(async () => {
    if (!sessionData?.user) {
      setProfiles([]);
      setActiveProfileId(null);
      return;
    }
    try {
      const data = await apiFetch<{ profiles: ProfileDTO[] }>("/api/profiles");
      setProfiles(data.profiles);

      const stored = getStoredProfileId();
      const validStored = data.profiles.find((p) => p.id === stored);
      const chosen = validStored ?? data.profiles[0] ?? null;
      if (chosen) {
        setActiveProfileId(chosen.id);
        setStoredProfileId(chosen.id);
      }
    } catch {
      setProfiles([]);
    }
  }, [sessionData?.user]);

  useEffect(() => {
    refreshProfiles();
  }, [refreshProfiles]);

  const selectProfile = useCallback((profileId: string) => {
    setActiveProfileId(profileId);
    setStoredProfileId(profileId);
  }, []);

  const refreshSession = useCallback(async () => {
    await refetch();
  }, [refetch]);

  const signOut = useCallback(async () => {
    await authClient.signOut();
    setStoredProfileId(null);
    setProfiles([]);
    setActiveProfileId(null);
    await refetch();
  }, [refetch]);

  const activeProfile =
    profiles.find((p) => p.id === activeProfileId) ?? profiles[0] ?? null;

  return (
    <AppContext.Provider
      value={{
        user,
        isAuthLoading: isPending,
        profiles,
        activeProfile,
        selectProfile,
        refreshProfiles,
        refreshSession,
        signOut,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error("useApp deve ser usado dentro de AppProvider");
  }
  return ctx;
}

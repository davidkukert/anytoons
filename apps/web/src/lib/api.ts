import { API_BASE_URL } from "./auth-client";

const PROFILE_STORAGE_KEY = "anytoons_active_profile_id";

export function getStoredProfileId(): string | null {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem(PROFILE_STORAGE_KEY);
}

export function setStoredProfileId(profileId: string | null) {
  if (typeof window === "undefined") return;
  if (profileId) {
    window.localStorage.setItem(PROFILE_STORAGE_KEY, profileId);
  } else {
    window.localStorage.removeItem(PROFILE_STORAGE_KEY);
  }
}

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

export async function apiFetch<T>(
  path: string,
  options: RequestInit & { profileId?: string | null } = {}
): Promise<T> {
  const { profileId, headers, ...rest } = options;
  const activeProfileId =
    profileId !== undefined ? profileId : getStoredProfileId();

  const mergedHeaders = new Headers(headers);
  if (!mergedHeaders.has("Content-Type") && rest.body) {
    mergedHeaders.set("Content-Type", "application/json");
  }
  if (activeProfileId) {
    mergedHeaders.set("x-profile-id", activeProfileId);
  }

  const res = await fetch(`${API_BASE_URL}${path}`, {
    ...rest,
    headers: mergedHeaders,
    credentials: "include",
    cache: rest.cache ?? "no-store",
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new ApiError(
      (data as { error?: string }).error || `Erro na requisição (${res.status})`,
      res.status
    );
  }

  return data as T;
}

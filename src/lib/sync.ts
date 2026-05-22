// Thin client for /api/session. Best-effort: failures fall back to localStorage.

import type { Profile, Session, StoryTurn } from "./profile";

interface ServerRow {
  id: string;
  profile: Profile;
  history: StoryTurn[];
  created_at: string;
}

export const createRemoteSession = async (profile: Profile): Promise<string | null> => {
  try {
    const r = await fetch("/api/session", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ profile }),
    });
    if (!r.ok) return null;
    const row = (await r.json()) as ServerRow;
    return row.id;
  } catch {
    return null;
  }
};

export const patchRemoteSession = async (
  id: string,
  patch: { profile?: Profile; history?: StoryTurn[] }
): Promise<boolean> => {
  try {
    const r = await fetch(`/api/session?id=${encodeURIComponent(id)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    });
    return r.ok;
  } catch {
    return false;
  }
};

export const fetchRemoteSession = async (id: string): Promise<Session | null> => {
  try {
    const r = await fetch(`/api/session?id=${encodeURIComponent(id)}`);
    if (!r.ok) return null;
    const row = (await r.json()) as ServerRow;
    return {
      id: row.id,
      profile: row.profile,
      history: row.history ?? [],
      createdAt: new Date(row.created_at).getTime(),
    };
  } catch {
    return null;
  }
};

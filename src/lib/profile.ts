export interface Profile {
  name: string;
  age?: string;
  // Free-text answers from the opening interview.
  answers: Record<string, string>;
  // Traits the LLM has inferred from choices so far.
  traits: string[];
  // A running line-by-line summary of who the reader is becoming.
  notes: string[];
}

export interface StoryTurn {
  stageIndex: number;
  stageId: string;
  prose: string;
  chosen?: string;
}

export interface Session {
  id?: string; // server-side session id (uuid) — set once /api/session POST succeeds
  profile: Profile;
  history: StoryTurn[];
  createdAt: number;
}

const KEY = "unfolding.session.v2";

export const loadSession = (): Session | null => {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as Session) : null;
  } catch {
    return null;
  }
};

export const saveSession = (s: Session) => {
  localStorage.setItem(KEY, JSON.stringify(s));
};

export const clearSession = () => localStorage.removeItem(KEY);

export const newSession = (profile: Profile): Session => ({
  profile,
  history: [],
  createdAt: Date.now(),
});

export const OPENING_QUESTIONS = [
  {
    key: "name",
    q: "What name should the story call you by?",
    placeholder: "your name",
    type: "input" as const,
  },
  {
    key: "age",
    q: "How many winters have you seen?",
    placeholder: "e.g. 31",
    type: "input" as const,
  },
  {
    key: "place",
    q: "Where do you live — and does it feel like home?",
    placeholder: "a city, a feeling, a contradiction",
    type: "textarea" as const,
  },
  {
    key: "longing",
    q: "What have you been quietly longing for, lately?",
    placeholder: "name it as plainly as you can",
    type: "textarea" as const,
  },
  {
    key: "weight",
    q: "What is weighing on you that you haven't quite set down?",
    placeholder: "a worry, a regret, a hope deferred",
    type: "textarea" as const,
  },
  {
    key: "joy",
    q: "When did you last feel fully alive? Describe the moment.",
    placeholder: "the texture of it",
    type: "textarea" as const,
  },
  {
    key: "avoid",
    q: "What in others do you find hardest to forgive?",
    placeholder: "be honest — this is just for the story",
    type: "textarea" as const,
  },
] as const;

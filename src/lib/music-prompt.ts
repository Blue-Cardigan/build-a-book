// Build ElevenLabs music prompts from the evolving profile.
// Used during onboarding (per-answer shifts) and the opening hold.

import type { Profile } from "./profile";

export const openingPrompt = (): string =>
  "ambient instrumental prelude, slow felt piano and warm pad, like the first page of a book being opened in candlelight, no vocals, loopable, gentle anticipation";

// Tonal palette per onboarding key — each new answer tilts the score.
const palette: Record<string, string> = {
  name: "soft solo piano introducing a personal theme, intimate room",
  age: "patient cello drone underneath, sense of accumulated time",
  place: "field-recording ambience suggesting the reader's stated place — wind, room tone, distant city or quiet country — woven under sustained pads",
  longing: "a yearning string melody opening upward, unresolved, hopeful",
  weight: "low cello, slow heartbeat percussion, gentle minor key — weight without despair",
  joy: "warm acoustic guitar and clarinet, sunlit, breathing room, faint smile",
  avoid: "darker harmonic colour, tension introduced, a dissonance softly held",
};

export const onboardingPrompt = (answers: Record<string, string>, latestKey: string): string => {
  const accent = palette[latestKey] ?? "ambient instrumental";
  // Use the actual words the reader just gave us, lightly redacted.
  const latestAnswer = (answers[latestKey] ?? "").replace(/\s+/g, " ").slice(0, 180);
  const all = Object.values(answers).join(" · ").slice(0, 260);

  return `Score for an interior, literary moment.
Primary feel: ${accent}.
The reader just shared: "${latestAnswer}".
Their broader self-portrait so far: ${all}.
Instrumental, no vocals, loopable, no sudden percussion hits, gentle dynamic range.`;
};

export const stagePrompt = (
  stageId: string,
  prose: string,
  profile: Profile
): string => {
  const map: Record<string, string> = {
    ordinary: "ambient, warm felt piano, soft room tone, dawn-light, gently melancholic",
    call: "cinematic ambient, a single distant horn, low strings rising, sense of summons",
    threshold: "drifting pads, sparse harp, breath of wind, crossing-over atmosphere",
    trial_attachment: "minor key cello, slow heartbeat percussion, weight and release",
    trial_shadow: "dark ambient, low drone, distant choir, tension without resolution",
    revelation: "luminous strings, suspended chord opening upward, awe and stillness",
    transformation: "rhythmic, hopeful piano arpeggios, building strings, quiet resolve",
    return: "warm acoustic guitar, soft piano, homecoming, gratitude, gentle closing",
  };
  const base = map[stageId] ?? "ambient instrumental";
  const snippet = prose.replace(/\s+/g, " ").slice(0, 140);
  return `${base}. Mood for a literary scene: ${snippet}. Reader is ${profile.name}. Instrumental, no vocals, loopable.`;
};

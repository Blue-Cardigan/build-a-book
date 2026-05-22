// The fixed spiritual meta-trajectory every story follows.
// Loosely a monomyth refracted through interior development:
// each stage names a developmental task. The LLM bends genre,
// setting, and tone to the profile — but the arc is constant.

export type StageId =
  | "ordinary"
  | "call"
  | "threshold"
  | "trial_attachment"
  | "trial_shadow"
  | "revelation"
  | "transformation"
  | "return";

export interface Stage {
  id: StageId;
  label: string;
  task: string; // what the protagonist (and player) is being asked to do
  prompt: string; // guidance to the story-writer LLM
}

export const TRAJECTORY: Stage[] = [
  {
    id: "ordinary",
    label: "I. The Ordinary World",
    task: "ground the reader in a life that is almost — but not quite — enough",
    prompt:
      "Open in a setting drawn from the reader's real life (use their stated longing or weight as the ambient pressure). Establish a small, sensory moment. End with a quiet disturbance — something out of place that they alone notice.",
  },
  {
    id: "call",
    label: "II. The Call",
    task: "an invitation arrives that cannot be unheard",
    prompt:
      "Present a clear summons — a figure, an object, a message, a place — that names something the reader has been avoiding. The choices should be: how does the protagonist respond to being seen?",
  },
  {
    id: "threshold",
    label: "III. Crossing",
    task: "leave the known behind",
    prompt:
      "The protagonist crosses into an unfamiliar inner or outer landscape. Use imagery from the reader's stated joys or fears. The choice should be one of approach: with what posture do they enter?",
  },
  {
    id: "trial_attachment",
    label: "IV. The First Trial — Attachment",
    task: "what must be set down to continue",
    prompt:
      "Confront the protagonist with something they are gripping too tightly — drawn from the reader's stated attachments, identity, or security. Make the cost real. The choice tests whether they can release.",
  },
  {
    id: "trial_shadow",
    label: "V. The Second Trial — The Shadow",
    task: "meet what was disowned",
    prompt:
      "The protagonist encounters a figure or force that mirrors their own disowned quality (use what the reader avoids, resents, or judges in others). It is not defeated by force. The choice is one of recognition.",
  },
  {
    id: "revelation",
    label: "VI. The Revelation",
    task: "see clearly, briefly, what has always been true",
    prompt:
      "A moment of stillness or rupture in which the protagonist sees the through-line of their own life from a new vantage. Speak directly to the reader's stated longing. The choice is how to receive the truth.",
  },
  {
    id: "transformation",
    label: "VII. Transformation",
    task: "be remade, and act from the new ground",
    prompt:
      "The protagonist must act from who they have become, not who they were. Stakes are concrete; the action is small but irreversible. The choice tests integration.",
  },
  {
    id: "return",
    label: "VIII. The Return",
    task: "bring the gift back to the ordinary world",
    prompt:
      "The protagonist returns to the opening setting, changed. Mirror the opening sensory image but transformed. End with a single sentence addressed to the reader by name. No choices — only a final continuation, then close.",
  },
];

export const stageAt = (i: number): Stage =>
  TRAJECTORY[Math.min(i, TRAJECTORY.length - 1)];

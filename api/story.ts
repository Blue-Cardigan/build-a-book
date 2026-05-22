// Generate the next story beat tailored to the profile + history.
// Calls OpenRouter and returns prose + 2-3 choices + extracted traits.

interface ProfileIn {
  name: string;
  age?: string;
  answers: Record<string, string>;
  traits: string[];
  notes: string[];
}
interface TurnIn {
  stageIndex: number;
  stageId: string;
  prose: string;
  chosen?: string;
}
interface Body {
  profile: ProfileIn;
  history: TurnIn[];
  stage: { id: string; label: string; task: string; prompt: string };
  isFinal: boolean;
}

const SYSTEM = `You are a literary author writing a deeply personal second-person story for one reader. The reader has shared real things about their life; treat them with the reverence of a wise friend. The arc is fixed (a spiritual journey of becoming), but the setting, genre, imagery and tone must be tailored to *this* reader.

RULES:
- Address the protagonist as "you". Never as "the protagonist".
- Use the reader's name sparingly — once or twice across the whole book — for impact.
- Prose: lyrical, sensory, present tense. 180–260 words per beat.
- Specifics over abstractions. One concrete image beats three adjectives.
- Do not summarize their answers back at them; transmute them into setting, character, weather, objects.
- Never break the fictional frame. Never mention "the AI", "the story", or self-help language.
- The stage's developmental task is the *real* subject. The plot is the vessel.
- If the final stage: no choices. End with one sentence directly addressing the reader by name.

Return STRICT JSON only:
{
  "prose": "the story beat in flowing prose",
  "choices": ["choice 1 (in-world, present-tense, ~6-12 words)", "choice 2", "choice 3"],
  "traits": ["one-or-two-word trait inferred from any prior choice, if any", "..."],
  "note": "a single sentence about who the reader is becoming, written in third person"
}
If final stage, return choices: [].`;

const buildUser = (b: Body): string => {
  const p = b.profile;
  const answersBlock = Object.entries(p.answers)
    .map(([k, v]) => `  ${k}: ${v}`)
    .join("\n");
  const traitsBlock = p.traits.length ? p.traits.join(", ") : "(none yet)";
  const notesBlock = p.notes.length
    ? p.notes.map((n, i) => `  ${i + 1}. ${n}`).join("\n")
    : "  (none yet)";
  const histBlock = b.history.length
    ? b.history
        .map(
          (h, i) =>
            `### Beat ${i + 1} — ${h.stageId}\n${h.prose}\n→ they chose: ${h.chosen ?? "(no choice)"}`
        )
        .join("\n\n")
    : "(this is the opening beat)";

  return `READER PROFILE
Name: ${p.name}
Age: ${p.age ?? "unknown"}
Their words:
${answersBlock}

Traits observed so far: ${traitsBlock}
Running notes on who they are becoming:
${notesBlock}

STORY SO FAR:
${histBlock}

CURRENT STAGE — ${b.stage.label}
Developmental task: ${b.stage.task}
Stage guidance: ${b.stage.prompt}
${b.isFinal ? "\nThis is the FINAL beat. No choices. Close the book." : ""}

Write the next beat now. Return JSON only.`;
};

export default async function handler(req: Request): Promise<Response> {
  if (req.method !== "POST") return new Response("Method not allowed", { status: 405 });

  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) return jsonErr("OPENROUTER_API_KEY missing", 500);

  let body: Body;
  try {
    body = (await req.json()) as Body;
  } catch {
    return jsonErr("invalid json", 400);
  }

  const messages = [
    { role: "system", content: SYSTEM },
    { role: "user", content: buildUser(body) },
  ];

  const r = await fetch("https://openrouter.ai/api/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
      "HTTP-Referer": "https://build-a-book.vercel.app",
      "X-Title": "The Unfolding",
    },
    body: JSON.stringify({
      model: "anthropic/claude-sonnet-4.5",
      messages,
      temperature: 0.9,
      max_tokens: 1400,
      response_format: { type: "json_object" },
    }),
  });

  if (!r.ok) {
    const t = await r.text();
    return jsonErr(`openrouter ${r.status}: ${t.slice(0, 400)}`, 502);
  }

  const data = (await r.json()) as {
    choices?: { message?: { content?: string } }[];
  };
  const raw = data.choices?.[0]?.message?.content ?? "";

  let parsed: { prose: string; choices: string[]; traits?: string[]; note?: string };
  try {
    parsed = JSON.parse(raw);
  } catch {
    // Try to salvage JSON from a markdown-fenced response.
    const m = raw.match(/\{[\s\S]*\}/);
    if (!m) return jsonErr("model returned non-JSON", 502);
    parsed = JSON.parse(m[0]);
  }

  return new Response(JSON.stringify(parsed), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
}

const jsonErr = (message: string, status: number) =>
  new Response(JSON.stringify({ error: message }), {
    status,
    headers: { "Content-Type": "application/json" },
  });

export const config = { runtime: "edge" };

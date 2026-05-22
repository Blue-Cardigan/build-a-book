// Streaming story endpoint. The model writes prose first, then a sentinel,
// then a small JSON tail with choices/traits/note. We forward the raw text
// stream to the client; the client renders prose progressively and parses
// the tail after the sentinel.
//
// Wire format (text/plain, chunked):
//   <prose tokens...>
//   <<<META>>>
//   {"choices":[...], "traits":[...], "note":"..."}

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

const SENTINEL = "<<<META>>>";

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

OUTPUT FORMAT — STRICT:
1. First, write ONLY the prose for this beat. No preamble, no header, no quotes.
2. Then, on a new line, write the literal string ${SENTINEL}
3. Then, on the next line, a single JSON object:
   {"choices": ["choice 1 (in-world, present-tense, ~6-12 words)", "choice 2", "choice 3"],
    "traits": ["one-or-two-word trait inferred from any prior choice, if any"],
    "note": "a single sentence about who the reader is becoming, written in third person"}

If this is the final stage, "choices" must be []. Do not write anything after the JSON object.`;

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

Write the next beat now. Remember: prose, then ${SENTINEL} on its own line, then the JSON tail.`;
};

export default async function handler(req: Request): Promise<Response> {
  if (req.method !== "POST") return new Response("Method not allowed", { status: 405 });

  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) return new Response(JSON.stringify({ error: "OPENROUTER_API_KEY missing" }), { status: 500 });

  let body: Body;
  try {
    body = (await req.json()) as Body;
  } catch {
    return new Response(JSON.stringify({ error: "invalid json" }), { status: 400 });
  }

  const upstream = await fetch("https://openrouter.ai/api/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
      "HTTP-Referer": "https://build-a-book.vercel.app",
      "X-Title": "The Unfolding",
    },
    body: JSON.stringify({
      model: "anthropic/claude-sonnet-4.5",
      stream: true,
      temperature: 0.9,
      max_tokens: 1400,
      messages: [
        { role: "system", content: SYSTEM },
        { role: "user", content: buildUser(body) },
      ],
    }),
    signal: req.signal,
  });

  if (!upstream.ok || !upstream.body) {
    const t = await upstream.text().catch(() => "");
    return new Response(`openrouter ${upstream.status}: ${t.slice(0, 400)}`, { status: 502 });
  }

  // Transform OpenRouter SSE → plain text stream of `delta.content` chunks.
  const out = new ReadableStream<Uint8Array>({
    async start(controller) {
      const reader = upstream.body!.getReader();
      const decoder = new TextDecoder();
      const encoder = new TextEncoder();
      let buf = "";
      try {
        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          buf += decoder.decode(value, { stream: true });
          let idx: number;
          while ((idx = buf.indexOf("\n")) >= 0) {
            const line = buf.slice(0, idx).trim();
            buf = buf.slice(idx + 1);
            if (!line.startsWith("data:")) continue;
            const data = line.slice(5).trim();
            if (data === "[DONE]") {
              controller.close();
              return;
            }
            try {
              const j = JSON.parse(data) as {
                choices?: { delta?: { content?: string } }[];
              };
              const piece = j.choices?.[0]?.delta?.content;
              if (piece) controller.enqueue(encoder.encode(piece));
            } catch {
              // ignore non-JSON keepalive frames
            }
          }
        }
        controller.close();
      } catch (e) {
        controller.error(e);
      }
    },
  });

  return new Response(out, {
    status: 200,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "no-store",
      "Transfer-Encoding": "chunked",
      "X-Sentinel": SENTINEL,
    },
  });
}

export const config = { runtime: "edge" };

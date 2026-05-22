// Generate an ambient music track for the current scene via ElevenLabs Music.
// Returns audio/mpeg bytes directly (streamed-as-bytes).

interface Body {
  prompt: string;
  durationMs?: number; // 10000 - 300000
}

export default async function handler(req: Request): Promise<Response> {
  if (req.method !== "POST") return new Response("Method not allowed", { status: 405 });

  const apiKey = process.env.ELEVENLABS_API_KEY;
  if (!apiKey) return new Response("ELEVENLABS_API_KEY missing", { status: 500 });

  let body: Body;
  try {
    body = (await req.json()) as Body;
  } catch {
    return new Response("invalid json", { status: 400 });
  }

  const durationMs = clamp(body.durationMs ?? 60000, 10000, 300000);

  const r = await fetch("https://api.elevenlabs.io/v1/music", {
    method: "POST",
    headers: {
      "xi-api-key": apiKey,
      "Content-Type": "application/json",
      Accept: "audio/mpeg",
    },
    body: JSON.stringify({
      prompt: body.prompt,
      music_length_ms: durationMs,
    }),
  });

  if (!r.ok) {
    const t = await r.text();
    return new Response(`elevenlabs ${r.status}: ${t.slice(0, 400)}`, { status: 502 });
  }

  // Forward audio bytes to client.
  return new Response(r.body, {
    status: 200,
    headers: {
      "Content-Type": "audio/mpeg",
      "Cache-Control": "no-store",
    },
  });
}

const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n));

export const config = { runtime: "edge" };

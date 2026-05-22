// Streaming music endpoint. GET so <audio src="..."> can consume it directly:
// playback starts as soon as ElevenLabs begins emitting bytes (~1-3s)
// instead of waiting for full composition (~5-12s).
//
//   GET /api/music?prompt=<text>&ms=<duration>

const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n));

export default async function handler(req: Request): Promise<Response> {
  const apiKey = process.env.ELEVENLABS_API_KEY;
  if (!apiKey) return new Response("ELEVENLABS_API_KEY missing", { status: 500 });

  const u = new URL(req.url);
  const prompt = u.searchParams.get("prompt");
  if (!prompt) return new Response("prompt required", { status: 400 });
  const durationMs = clamp(Number(u.searchParams.get("ms") ?? 20000), 10000, 300000);

  // Forward client cancellation upstream so a superseded request is dropped.
  const upstream = await fetch("https://api.elevenlabs.io/v1/music/stream", {
    method: "POST",
    headers: {
      "xi-api-key": apiKey,
      "Content-Type": "application/json",
      Accept: "audio/mpeg",
    },
    body: JSON.stringify({
      prompt,
      music_length_ms: durationMs,
    }),
    signal: req.signal,
  });

  if (!upstream.ok) {
    const t = await upstream.text().catch(() => "");
    return new Response(`elevenlabs ${upstream.status}: ${t.slice(0, 400)}`, { status: 502 });
  }

  return new Response(upstream.body, {
    status: 200,
    headers: {
      "Content-Type": "audio/mpeg",
      "Cache-Control": "no-store",
      "Transfer-Encoding": "chunked",
    },
  });
}

export const config = { runtime: "edge" };

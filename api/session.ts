// CRUD for one reader's session. Uses Supabase PostgREST with the
// secret (service-role) key to bypass RLS — never expose this to the client.
//
//   POST /api/session             -> create  { profile }            -> { id, ...row }
//   GET  /api/session?id=<uuid>   -> read                            -> row | 404
//   PATCH /api/session?id=<uuid>  -> update  { profile?, history? } -> row

interface Row {
  id: string;
  profile: unknown;
  history: unknown;
  created_at: string;
  updated_at: string;
}

const env = () => {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) throw new Error("SUPABASE_URL / SUPABASE_SECRET_KEY missing");
  return { url, key };
};

const headers = (key: string, extra: Record<string, string> = {}): HeadersInit => ({
  apikey: key,
  Authorization: `Bearer ${key}`,
  "Content-Type": "application/json",
  ...extra,
});

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });

export default async function handler(req: Request): Promise<Response> {
  let url: string, key: string;
  try {
    ({ url, key } = env());
  } catch (e) {
    return json({ error: (e as Error).message }, 500);
  }

  const u = new URL(req.url);
  const id = u.searchParams.get("id") ?? undefined;
  const base = `${url}/rest/v1/sessions`;

  if (req.method === "GET") {
    if (!id) return json({ error: "id required" }, 400);
    const r = await fetch(`${base}?id=eq.${encodeURIComponent(id)}&select=*`, {
      headers: headers(key),
    });
    if (!r.ok) return json({ error: await r.text() }, 502);
    const rows = (await r.json()) as Row[];
    if (!rows.length) return json({ error: "not found" }, 404);
    return json(rows[0]);
  }

  if (req.method === "POST") {
    const body = (await req.json().catch(() => null)) as { profile?: unknown } | null;
    if (!body?.profile) return json({ error: "profile required" }, 400);
    const r = await fetch(base, {
      method: "POST",
      headers: headers(key, { Prefer: "return=representation" }),
      body: JSON.stringify({ profile: body.profile, history: [] }),
    });
    if (!r.ok) return json({ error: await r.text() }, 502);
    const rows = (await r.json()) as Row[];
    return json(rows[0], 201);
  }

  if (req.method === "PATCH") {
    if (!id) return json({ error: "id required" }, 400);
    const body = (await req.json().catch(() => null)) as
      | { profile?: unknown; history?: unknown }
      | null;
    if (!body) return json({ error: "body required" }, 400);
    const patch: Record<string, unknown> = {};
    if (body.profile !== undefined) patch.profile = body.profile;
    if (body.history !== undefined) patch.history = body.history;
    if (!Object.keys(patch).length) return json({ error: "nothing to update" }, 400);
    const r = await fetch(`${base}?id=eq.${encodeURIComponent(id)}`, {
      method: "PATCH",
      headers: headers(key, { Prefer: "return=representation" }),
      body: JSON.stringify(patch),
    });
    if (!r.ok) return json({ error: await r.text() }, 502);
    const rows = (await r.json()) as Row[];
    if (!rows.length) return json({ error: "not found" }, 404);
    return json(rows[0]);
  }

  return json({ error: "method not allowed" }, 405);
}

export const config = { runtime: "edge" };

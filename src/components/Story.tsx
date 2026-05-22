import { useEffect, useState } from "react";
import { stageAt, TRAJECTORY } from "../lib/trajectory";
import type { Profile, Session, StoryTurn } from "../lib/profile";

interface Props {
  session: Session;
  onUpdate: (next: Session) => void;
  onMusicPrompt: (p: string) => void;
  onReset: () => void;
}

interface BeatResponse {
  prose: string;
  choices: string[];
  traits?: string[];
  note?: string;
}

export default function Story({ session, onUpdate, onMusicPrompt, onReset }: Props) {
  const [current, setCurrent] = useState<BeatResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const stageIndex = session.history.length;
  const isFinished = stageIndex >= TRAJECTORY.length;
  const stage = stageAt(stageIndex);

  useEffect(() => {
    // Fetch the next beat whenever the history length grows past what we've rendered.
    if (isFinished) return;
    void fetchBeat();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stageIndex]);

  const fetchBeat = async () => {
    setLoading(true);
    setErr(null);
    try {
      const r = await fetch("/api/story", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          profile: session.profile,
          history: session.history,
          stage,
          isFinal: stage.id === "return",
        }),
      });
      if (!r.ok) throw new Error(await r.text());
      const data = (await r.json()) as BeatResponse;
      setCurrent(data);
      onMusicPrompt(deriveMusicPrompt(stage.id, data.prose, session.profile));
    } catch (e: unknown) {
      const m = e instanceof Error ? e.message : String(e);
      setErr(m);
    } finally {
      setLoading(false);
    }
  };

  const choose = (choice: string) => {
    if (!current) return;
    const turn: StoryTurn = {
      stageIndex,
      stageId: stage.id,
      prose: current.prose,
      chosen: choice,
    };
    const profile: Profile = {
      ...session.profile,
      traits: dedupe([...session.profile.traits, ...(current.traits ?? [])]).slice(-20),
      notes: current.note ? [...session.profile.notes, current.note].slice(-12) : session.profile.notes,
    };
    setCurrent(null);
    onUpdate({ ...session, profile, history: [...session.history, turn] });
  };

  const closeBook = () => {
    if (!current) return;
    const turn: StoryTurn = {
      stageIndex,
      stageId: stage.id,
      prose: current.prose,
    };
    const profile: Profile = {
      ...session.profile,
      traits: dedupe([...session.profile.traits, ...(current.traits ?? [])]).slice(-20),
      notes: current.note ? [...session.profile.notes, current.note].slice(-12) : session.profile.notes,
    };
    onUpdate({ ...session, profile, history: [...session.history, turn] });
    setCurrent(null);
  };

  if (isFinished) {
    return (
      <div className="card fade-in">
        <div className="scene-title"><span>fin.</span></div>
        <div className="prose">
          {session.history.map((h, i) => (
            <div key={i} style={{ marginBottom: "2.4em" }}>
              <div className="scene-title">{TRAJECTORY[h.stageIndex]?.label}</div>
              {h.prose.split("\n").map((p, j) => <p key={j}>{p}</p>)}
            </div>
          ))}
        </div>
        <div className="footer-actions">
          <button className="linkbtn" onClick={onReset}>Begin a new book</button>
        </div>
      </div>
    );
  }

  return (
    <div>
      <div className="bar">
        <span style={{ width: `${((stageIndex + (current ? 0.5 : 0)) / TRAJECTORY.length) * 100}%` }} />
      </div>
      <div className="scene-title">{stage.label}</div>

      {loading && <div className="loading">the page is being written</div>}
      {err && (
        <div className="card">
          <div className="label">A pause</div>
          <p className="muted">{err}</p>
          <button className="btn" onClick={fetchBeat}>Try again</button>
        </div>
      )}

      {current && !loading && (
        <div className="card fade-in">
          <div className="prose">
            {current.prose.split("\n").filter(Boolean).map((p, i) => <p key={i}>{p}</p>)}
          </div>
          {current.choices.length > 0 ? (
            <div className="choices">
              {current.choices.map((c, i) => (
                <button key={i} className="choice" onClick={() => choose(c)}>{c}</button>
              ))}
            </div>
          ) : (
            <div className="footer-actions">
              <button className="btn" onClick={closeBook}>Close the book</button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

const dedupe = (xs: string[]) => Array.from(new Set(xs.map((s) => s.toLowerCase()))).map((s) => s);

const deriveMusicPrompt = (stageId: string, prose: string, profile: Profile): string => {
  const palette: Record<string, string> = {
    ordinary: "ambient, warm felt piano, soft room tone, dawn-light, gently melancholic",
    call: "cinematic ambient, a single distant horn, low strings rising, sense of summons",
    threshold: "drifting pads, sparse harp, breath of wind, crossing-over atmosphere",
    trial_attachment: "minor key cello, slow heartbeat percussion, weight and release",
    trial_shadow: "dark ambient, low drone, distant choir, tension without resolution",
    revelation: "luminous strings, suspended chord opening upward, awe and stillness",
    transformation: "rhythmic, hopeful piano arpeggios, building strings, quiet resolve",
    return: "warm acoustic guitar, soft piano, homecoming, gratitude, gentle closing",
  };
  const base = palette[stageId] ?? "ambient instrumental";
  const snippet = prose.replace(/\s+/g, " ").slice(0, 140);
  return `${base}. Mood for a literary scene: ${snippet}. Reader is ${profile.name}. Instrumental, no vocals, loopable.`;
};

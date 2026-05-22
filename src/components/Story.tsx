import { useEffect, useRef, useState } from "react";
import { stageAt, TRAJECTORY } from "../lib/trajectory";
import type { Profile, Session, StoryTurn } from "../lib/profile";
import { stagePrompt } from "../lib/music-prompt";

interface Props {
  session: Session;
  onUpdate: (next: Session) => void;
  onMusicPrompt: (p: string) => void;
  onReset: () => void;
}

interface Meta {
  choices: string[];
  traits?: string[];
  note?: string;
}

const SENTINEL = "<<<META>>>";

export default function Story({ session, onUpdate, onMusicPrompt, onReset }: Props) {
  const [prose, setProse] = useState<string>("");
  const [meta, setMeta] = useState<Meta | null>(null);
  const [streaming, setStreaming] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const musicSent = useRef(false);
  const aborter = useRef<AbortController | null>(null);
  const proseRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!streaming) return;
    const el = proseRef.current;
    if (!el) return;
    el.scrollTop = el.scrollHeight;
  }, [prose, streaming]);

  const stageIndex = session.history.length;
  const isFinished = stageIndex >= TRAJECTORY.length;
  const stage = stageAt(stageIndex);

  useEffect(() => {
    if (isFinished) return;
    void fetchBeat();
    return () => aborter.current?.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stageIndex]);

  const fetchBeat = async () => {
    aborter.current?.abort();
    const ctl = new AbortController();
    aborter.current = ctl;
    setProse("");
    setMeta(null);
    setErr(null);
    setStreaming(true);
    musicSent.current = false;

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
        signal: ctl.signal,
      });
      if (!r.ok || !r.body) throw new Error(await r.text());

      const reader = r.body.getReader();
      const decoder = new TextDecoder();
      let buf = "";
      let proseDone = false;
      let proseAccum = "";

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buf += decoder.decode(value, { stream: true });

        if (!proseDone) {
          const sIdx = buf.indexOf(SENTINEL);
          if (sIdx >= 0) {
            // Emit any prose before the sentinel, then keep the tail in buf for JSON parse.
            const head = buf.slice(0, sIdx);
            proseAccum += head;
            setProse(proseAccum);
            buf = buf.slice(sIdx + SENTINEL.length);
            proseDone = true;
            // Kick off the music shift now that we have full prose.
            if (!musicSent.current) {
              onMusicPrompt(stagePrompt(stage.id, proseAccum, session.profile));
              musicSent.current = true;
            }
          } else {
            // Hold back the last few chars in case the sentinel is straddling chunks.
            const safe = buf.length - (SENTINEL.length - 1);
            if (safe > 0) {
              proseAccum += buf.slice(0, safe);
              setProse(proseAccum);
              buf = buf.slice(safe);
            }
          }
        }
      }

      // Flush any remaining decoder state, then parse meta tail.
      buf += decoder.decode();
      if (!proseDone) {
        // No sentinel seen at all — treat entire stream as prose, no meta.
        proseAccum += buf;
        setProse(proseAccum);
        setMeta({ choices: [] });
        if (!musicSent.current) {
          onMusicPrompt(stagePrompt(stage.id, proseAccum, session.profile));
          musicSent.current = true;
        }
      } else {
        const tail = buf.trim();
        try {
          const m = JSON.parse(tail.match(/\{[\s\S]*\}/)?.[0] ?? tail) as Meta;
          setMeta({ choices: m.choices ?? [], traits: m.traits, note: m.note });
        } catch {
          setMeta({ choices: [] });
        }
      }
    } catch (e: unknown) {
      if ((e as { name?: string }).name === "AbortError") return;
      setErr(e instanceof Error ? e.message : String(e));
    } finally {
      setStreaming(false);
    }
  };

  const commit = (choice: string | undefined) => {
    if (!meta) return;
    const turn: StoryTurn = {
      stageIndex,
      stageId: stage.id,
      prose,
      chosen: choice,
    };
    const profile: Profile = {
      ...session.profile,
      traits: dedupe([...session.profile.traits, ...(meta.traits ?? [])]).slice(-20),
      notes: meta.note ? [...session.profile.notes, meta.note].slice(-12) : session.profile.notes,
    };
    setProse("");
    setMeta(null);
    onUpdate({ ...session, profile, history: [...session.history, turn] });
  };

  if (isFinished) {
    return (
      <div className="stage">
        <div className="scene-title"><span>fin.</span></div>
        <div className="card fade-in">
          <div className="prose" ref={proseRef}>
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
      </div>
    );
  }

  const showCard = streaming || prose.length > 0;

  return (
    <div className="stage">
      <div className="bar">
        <span style={{ width: `${((stageIndex + (meta ? 0.5 : 0)) / TRAJECTORY.length) * 100}%` }} />
      </div>
      <div className="scene-title">{stage.label}</div>

      {streaming && !prose && <div className="loading">the page is being written</div>}
      {err && (
        <div className="card">
          <div className="label">A pause</div>
          <p className="muted">{err}</p>
          <button className="btn" onClick={fetchBeat}>Try again</button>
        </div>
      )}

      {showCard && (
        <div className="card fade-in">
          <div className="prose" ref={proseRef}>
            {prose.split(/\n\n+/).filter(Boolean).map((p, i) => (
              <p key={i}>{p}{streaming && i === proseLastIndex(prose) ? <span className="caret">▍</span> : null}</p>
            ))}
          </div>
          {meta && !streaming && (
            meta.choices.length > 0 ? (
              <div className="choices">
                {meta.choices.map((c, i) => (
                  <button key={i} className="choice" onClick={() => commit(c)}>{c}</button>
                ))}
              </div>
            ) : (
              <div className="footer-actions">
                <button className="btn" onClick={() => commit(undefined)}>Close the book</button>
              </div>
            )
          )}
        </div>
      )}
    </div>
  );
}

const dedupe = (xs: string[]) => Array.from(new Set(xs.map((s) => s.toLowerCase()))).map((s) => s);
const proseLastIndex = (s: string) => Math.max(0, s.split(/\n\n+/).filter(Boolean).length - 1);

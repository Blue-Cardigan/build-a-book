import { useEffect, useRef, useState } from "react";

interface Props {
  prompt: string | null;
  enabled: boolean;
  onToggle: () => void;
}

// Crossfades between two <audio> elements pointed at the streaming
// /api/music endpoint. Playback begins as soon as bytes arrive from
// ElevenLabs; the previous track keeps looping under it until the
// incoming track has buffered enough to play.
export default function Music({ prompt, enabled, onToggle }: Props) {
  const aRef = useRef<HTMLAudioElement | null>(null);
  const bRef = useRef<HTMLAudioElement | null>(null);
  const [activeIdx, setActiveIdx] = useState(0);
  const [status, setStatus] = useState<"idle" | "loading" | "playing" | "blocked" | "error">("idle");
  const lastPromptRef = useRef<string | null>(null);
  const pendingPlayRef = useRef<(() => Promise<void>) | null>(null);

  const TARGET_VOLUME = 0.32;
  const FADE_MS = 1400;

  useEffect(() => {
    if (!enabled || !prompt || prompt === lastPromptRef.current) return;
    lastPromptRef.current = prompt;
    let cancelled = false;

    const incoming = activeIdx === 0 ? bRef.current : aRef.current;
    const outgoing = activeIdx === 0 ? aRef.current : bRef.current;
    if (!incoming) return;

    setStatus((s) => (s === "playing" ? "playing" : "loading"));

    // Setting src triggers an HTTP GET; assigning a new src to the same element
    // (or to "") aborts the previous one. We point the *incoming* element at
    // the new prompt so the outgoing keeps audible while we wait for canplay.
    incoming.src = `/api/music?prompt=${encodeURIComponent(prompt)}&ms=20000`;
    incoming.loop = true;
    incoming.volume = 0;

    const onCanPlay = async () => {
      if (cancelled) return;
      try {
        await incoming.play();
        setStatus("playing");
        crossfade(incoming, outgoing);
        setActiveIdx((i) => (i === 0 ? 1 : 0));
        pendingPlayRef.current = null;
      } catch {
        setStatus("blocked");
        pendingPlayRef.current = onCanPlay;
      }
    };

    const onError = () => {
      if (!cancelled) setStatus("error");
    };

    incoming.addEventListener("canplay", onCanPlay, { once: true });
    incoming.addEventListener("error", onError, { once: true });

    return () => {
      cancelled = true;
      incoming.removeEventListener("canplay", onCanPlay);
      incoming.removeEventListener("error", onError);
    };
  }, [prompt, enabled]);

  useEffect(() => {
    const active = activeIdx === 0 ? aRef.current : bRef.current;
    if (!enabled) {
      aRef.current?.pause();
      bRef.current?.pause();
      setStatus("idle");
    } else if (active?.src) {
      active.play().then(() => setStatus("playing")).catch(() => setStatus("blocked"));
    }
  }, [enabled, activeIdx]);

  useEffect(() => {
    if (status !== "blocked") return;
    const resume = () => {
      const fn = pendingPlayRef.current;
      pendingPlayRef.current = null;
      if (fn) void fn();
      window.removeEventListener("pointerdown", resume);
      window.removeEventListener("keydown", resume);
    };
    window.addEventListener("pointerdown", resume, { once: true });
    window.addEventListener("keydown", resume, { once: true });
    return () => {
      window.removeEventListener("pointerdown", resume);
      window.removeEventListener("keydown", resume);
    };
  }, [status]);

  const crossfade = (incoming: HTMLAudioElement, outgoing: HTMLAudioElement | null) => {
    const start = performance.now();
    const step = () => {
      const t = Math.min(1, (performance.now() - start) / FADE_MS);
      incoming.volume = TARGET_VOLUME * t;
      if (outgoing) outgoing.volume = TARGET_VOLUME * (1 - t);
      if (t < 1) requestAnimationFrame(step);
      else if (outgoing) {
        outgoing.pause();
        outgoing.removeAttribute("src");
        outgoing.load();
      }
    };
    requestAnimationFrame(step);
  };

  const label =
    status === "loading"
      ? "tuning…"
      : status === "playing"
        ? "score: live"
        : status === "blocked"
          ? "tap to begin"
          : status === "error"
            ? "silent"
            : enabled
              ? "ready"
              : "muted";

  return (
    <div className="music" onClick={onToggle} role="button" title="Toggle music">
      <audio ref={aRef} preload="auto" />
      <audio ref={bRef} preload="auto" />
      <span className={`dot ${status === "playing" ? "live" : ""}`} />
      <span>{label}</span>
    </div>
  );
}

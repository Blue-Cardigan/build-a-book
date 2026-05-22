import { useEffect, useRef, useState } from "react";

interface Props {
  prompt: string | null; // when this changes, a new track is generated and crossfaded in
  enabled: boolean;
  onToggle: () => void;
}

// Crossfade between two <audio> elements so prompt-shifts feel like a tide,
// not a cut. The element currently audible is tracked by `activeIdx`.
export default function Music({ prompt, enabled, onToggle }: Props) {
  const aRef = useRef<HTMLAudioElement | null>(null);
  const bRef = useRef<HTMLAudioElement | null>(null);
  const [activeIdx, setActiveIdx] = useState(0);
  const [status, setStatus] = useState<"idle" | "loading" | "playing" | "blocked" | "error">("idle");
  const lastPromptRef = useRef<string | null>(null);
  const pendingPlayRef = useRef<(() => Promise<void>) | null>(null);

  const TARGET_VOLUME = 0.32;
  const FADE_MS = 1200;

  // Generate + crossfade a new track whenever prompt changes.
  useEffect(() => {
    if (!enabled || !prompt || prompt === lastPromptRef.current) return;
    lastPromptRef.current = prompt;
    let cancelled = false;

    (async () => {
      setStatus((s) => (s === "playing" ? "playing" : "loading"));
      try {
        const r = await fetch("/api/music", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ prompt, durationMs: 60000 }),
        });
        if (!r.ok) throw new Error(await r.text());
        const blob = await r.blob();
        if (cancelled) return;
        const url = URL.createObjectURL(blob);

        const incoming = activeIdx === 0 ? bRef.current : aRef.current;
        const outgoing = activeIdx === 0 ? aRef.current : bRef.current;
        if (!incoming) return;

        incoming.src = url;
        incoming.loop = true;
        incoming.volume = 0;

        const tryPlay = async () => {
          try {
            await incoming.play();
            setStatus("playing");
            crossfade(incoming, outgoing);
            setActiveIdx((i) => (i === 0 ? 1 : 0));
            pendingPlayRef.current = null;
          } catch {
            setStatus("blocked");
            pendingPlayRef.current = tryPlay;
          }
        };
        await tryPlay();
      } catch (e) {
        console.warn("music gen failed", e);
        if (!cancelled) setStatus("error");
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [prompt, enabled]);

  // Pause/resume on enable toggle.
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

  // Resume a blocked autoplay on first user gesture anywhere on the page.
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
        if (outgoing.src.startsWith("blob:")) URL.revokeObjectURL(outgoing.src);
        outgoing.removeAttribute("src");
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

import { useEffect, useRef, useState } from "react";

interface Props {
  prompt: string | null; // when this changes, a new track is generated
  enabled: boolean;
  onToggle: () => void;
}

export default function Music({ prompt, enabled, onToggle }: Props) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [status, setStatus] = useState<"idle" | "loading" | "playing" | "error">("idle");
  const lastPromptRef = useRef<string | null>(null);

  useEffect(() => {
    if (!enabled || !prompt || prompt === lastPromptRef.current) return;
    lastPromptRef.current = prompt;
    let cancelled = false;

    (async () => {
      setStatus("loading");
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
        if (audioRef.current) {
          audioRef.current.src = url;
          audioRef.current.loop = true;
          audioRef.current.volume = 0.35;
          await audioRef.current.play().catch(() => {});
          setStatus("playing");
        }
      } catch (e) {
        console.warn("music gen failed", e);
        if (!cancelled) setStatus("error");
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [prompt, enabled]);

  useEffect(() => {
    if (!enabled && audioRef.current) {
      audioRef.current.pause();
      setStatus("idle");
    } else if (enabled && audioRef.current?.src) {
      audioRef.current.play().catch(() => {});
      setStatus("playing");
    }
  }, [enabled]);

  return (
    <div className="music" onClick={onToggle} role="button" title="Toggle music">
      <audio ref={audioRef} />
      <span className={`dot ${status === "playing" ? "live" : ""}`} />
      <span>
        {status === "loading"
          ? "tuning…"
          : status === "playing"
            ? "score: live"
            : status === "error"
              ? "silent"
              : enabled
                ? "ready"
                : "muted"}
      </span>
    </div>
  );
}

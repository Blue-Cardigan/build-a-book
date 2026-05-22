import { useState } from "react";
import { OPENING_QUESTIONS, type Profile } from "../lib/profile";
import { onboardingPrompt } from "../lib/music-prompt";

interface Props {
  onComplete: (p: Profile) => void;
  onMusicPrompt: (p: string) => void;
}

export default function Onboarding({ onComplete, onMusicPrompt }: Props) {
  const [idx, setIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [value, setValue] = useState("");

  const q = OPENING_QUESTIONS[idx];
  const isLast = idx === OPENING_QUESTIONS.length - 1;
  const progress = ((idx + 1) / OPENING_QUESTIONS.length) * 100;

  const next = () => {
    const v = value.trim();
    if (!v) return;
    const updated = { ...answers, [q.key]: v };
    setAnswers(updated);
    setValue("");
    onMusicPrompt(onboardingPrompt(updated, q.key));
    if (isLast) {
      const { name, age, ...rest } = updated;
      onComplete({
        name: name || "friend",
        age,
        answers: rest,
        traits: [],
        notes: [],
      });
    } else {
      setIdx(idx + 1);
    }
  };

  return (
    <div>
      <div className="bar"><span style={{ width: `${progress}%` }} /></div>
      <div className="card fade-in" key={idx}>
        <div className="label">Before we begin · {idx + 1} of {OPENING_QUESTIONS.length}</div>
        <div className="q">{q.q}</div>
        {q.type === "input" ? (
          <input
            className="input"
            placeholder={q.placeholder}
            value={value}
            onChange={(e) => setValue(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && next()}
            autoFocus
          />
        ) : (
          <textarea
            className="textarea"
            placeholder={q.placeholder}
            value={value}
            onChange={(e) => setValue(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) next();
            }}
            autoFocus
          />
        )}
        <div className="row">
          <span className="muted">
            {q.type === "textarea" ? "⌘+Enter to continue" : "Enter to continue"}
          </span>
          <button className="btn" onClick={next} disabled={!value.trim()}>
            {isLast ? "Begin" : "Next"}
          </button>
        </div>
      </div>
    </div>
  );
}

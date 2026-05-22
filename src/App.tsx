import { useEffect, useState } from "react";
import Onboarding from "./components/Onboarding";
import Story from "./components/Story";
import Music from "./components/Music";
import {
  clearSession,
  loadSession,
  newSession,
  saveSession,
  type Profile,
  type Session,
} from "./lib/profile";

export default function App() {
  const [session, setSession] = useState<Session | null>(null);
  const [hydrated, setHydrated] = useState(false);
  const [musicPrompt, setMusicPrompt] = useState<string | null>(null);
  const [musicOn, setMusicOn] = useState(true);

  useEffect(() => {
    setSession(loadSession());
    setHydrated(true);
  }, []);

  const update = (s: Session) => {
    setSession(s);
    saveSession(s);
  };

  const start = (profile: Profile) => {
    const s = newSession(profile);
    setSession(s);
    saveSession(s);
  };

  const reset = () => {
    clearSession();
    setSession(null);
    setMusicPrompt(null);
  };

  if (!hydrated) return null;

  return (
    <div className="app">
      <div className="title">The Unfolding</div>
      <div className="subtitle">A book written, page by page, for you</div>

      {!session ? (
        <Onboarding onComplete={start} />
      ) : (
        <Story
          session={session}
          onUpdate={update}
          onMusicPrompt={setMusicPrompt}
          onReset={reset}
        />
      )}

      {session && (
        <div className="footer-actions">
          <button className="linkbtn" onClick={reset}>start over</button>
        </div>
      )}

      <Music
        prompt={musicPrompt}
        enabled={musicOn}
        onToggle={() => setMusicOn((v) => !v)}
      />
    </div>
  );
}

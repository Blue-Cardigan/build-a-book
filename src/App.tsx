import { useEffect, useRef, useState } from "react";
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
import { createRemoteSession, fetchRemoteSession, patchRemoteSession } from "./lib/sync";
import { openingPrompt } from "./lib/music-prompt";

export default function App() {
  const [session, setSession] = useState<Session | null>(null);
  const [hydrated, setHydrated] = useState(false);
  const [musicPrompt, setMusicPrompt] = useState<string | null>(null);
  const [musicOn, setMusicOn] = useState(true);
  const syncDebounce = useRef<number | null>(null);

  // On mount: kick off opening music, then hydrate from local + server.
  useEffect(() => {
    setMusicPrompt(openingPrompt());
    (async () => {
      const local = loadSession();
      setSession(local);
      setHydrated(true);
      if (local?.id) {
        const remote = await fetchRemoteSession(local.id);
        if (remote) {
          setSession(remote);
          saveSession(remote);
        }
      }
    })();
  }, []);

  // Debounced server sync whenever session changes.
  useEffect(() => {
    if (!session?.id) return;
    if (syncDebounce.current) window.clearTimeout(syncDebounce.current);
    syncDebounce.current = window.setTimeout(() => {
      void patchRemoteSession(session.id!, {
        profile: session.profile,
        history: session.history,
      });
    }, 600);
    return () => {
      if (syncDebounce.current) window.clearTimeout(syncDebounce.current);
    };
  }, [session]);

  const update = (s: Session) => {
    setSession(s);
    saveSession(s);
  };

  const start = async (profile: Profile) => {
    const local = newSession(profile);
    setSession(local);
    saveSession(local);
    const id = await createRemoteSession(profile);
    if (id) {
      const withId = { ...local, id };
      setSession(withId);
      saveSession(withId);
    }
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
        <Onboarding onComplete={start} onMusicPrompt={setMusicPrompt} />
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

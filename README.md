# The Unfolding

A choose-your-own-adventure written live, page by page, for the person reading it. Each book follows the same eight-stage spiritual arc — Ordinary → Call → Threshold → Two Trials → Revelation → Transformation → Return — but the setting, imagery, and tone are tailored to a profile the story builds about you as you read.

Live ambient score is composed per scene by ElevenLabs Music.

## Stack
- Vite + React + TypeScript
- Vercel Edge Functions (`/api/story`, `/api/music`)
- OpenRouter (Claude Sonnet 4.5) for prose
- ElevenLabs Music API for the score
- Profile + history persisted in `localStorage`

## Env vars
Required in `.env` (and on Vercel):
- `OPENROUTER_API_KEY`
- `ELEVENLABS_API_KEY`

## Run
```
npm install
npm run dev        # vercel dev (serves edge functions + vite)
# or front-end only:
npm run vite
```

## Deploy
```
vercel
```

## How it works
1. **Onboarding** collects 7 personal answers (name, age, place, longing, weight, joy, what you can't forgive).
2. **Trajectory** (`src/lib/trajectory.ts`) is a fixed 8-stage developmental arc.
3. **`/api/story`** sends the profile + history + current stage to Claude, which returns prose + 2–3 in-world choices + inferred traits + a one-line note on who you are becoming. Those traits/notes feed into the next call.
4. **`/api/music`** turns each scene into an ElevenLabs Music prompt and streams the audio back to loop under the page.

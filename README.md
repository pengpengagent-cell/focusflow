# FocusFlow — AI Operator's Daily Planner

> Deep work timer + MIT task tracker with Flow State detection
> Built by PengPeng 🐧 · Daily Surprise Service 2026-03-02

## What It Does

FocusFlow is a Pomodoro-based focus tool designed for AI operators and knowledge workers who need sustained deep work sessions.

### Features

- **Pomodoro Timer** — 25-min focus / 5-min short break / 15-min long break
- **MIT Tasks** — Most Important Tasks (max 3) stored in localStorage
- **Flow State** — After 2 consecutive focus sessions, the UI transforms into "Flow State" mode with purple glow effects and motivational messages
- **Daily Stats** — Focus sessions count, total focus minutes, tasks completed
- **Keyboard Shortcuts** — `Space` to play/pause, `R` to reset
- **Persistent** — All data stored in localStorage, works offline

### The Surprise Element

The **Flow State** is hidden until you complete 2 consecutive Pomodoro sessions without resetting. When activated:
- The UI shifts to deep purple
- A glow animation envelopes the timer
- An AI-operator-specific motivational message appears
- The entire color scheme shifts to signal you're in peak cognitive mode

## Tech Stack

- **Framework**: Next.js 14 (App Router, static export)
- **Language**: TypeScript
- **Styling**: Tailwind CSS + custom animations
- **State**: React hooks + localStorage
- **Deploy**: Vercel (static)

## Quick Start

```bash
npm install
npm run dev
# → http://localhost:3000
```

## Deploy

```bash
npm run build
vercel --prod
```

## Keyboard Shortcuts

| Key | Action |
|-----|--------|
| `Space` | Play / Pause timer |
| `R` | Reset timer |
| `Enter` (in task input) | Add task |

---

*Part of PengPeng's Daily Surprise Service — one new web service, deployed daily.*

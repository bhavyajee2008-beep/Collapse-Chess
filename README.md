# Collapse Chess

> Two-player real-time chess featuring **Collapse Chess** (where the outer ring of 28 squares drops after 10 moves, leaving an intense 6×6 endgame) and **Normal Chess** (classic 8×8 rules).

In **Collapse Chess**, play begins like standard chess—until Black completes move 10. At that moment, the outer perimeter (`a` & `h` files, `1` & `8` ranks) shatters away, shrinking the battlefield to `b2`–`g7`. Any piece left on the edge falls off the board, including kings. You can also switch the lobby toggle to **Normal Chess** at any time to play classic 8×8 chess online or locally with the same themes, clocks, and PGN export.

---

## Game Modes

- **Collapse Chess (Default):**
  1. **Standard Opening (Moves 1–10):** Normal chess rules apply for the first 20 plies (`COLLAPSE_PLY = 20`). Starting on move 8, the outer ring pulses as a danger-zone warning.
  2. **The Collapse (After Black's 10th Move):** The 28 border squares (`a1–h1`, `a8–h8`, `a2–a7`, `h2–h7`) are permanently removed, leaving a 6×6 inner board (`b2` through `g7`).
  3. **Pieces & Kings on the Edge:** Every piece still standing on a border square is removed from play. Both kings start on border squares (`e1` and `e8`); if your king is on the border when the drop happens, you lose (or draw if both kings fall). *(Castling does not save your king because `c1`, `g1`, `c8`, and `g8` are also border squares.)*
  4. **Early Promotion:** After the collapse, White promotes on rank `7` and Black promotes on rank `2`. Pawns already standing on those ranks at the moment of collapse immediately promote to queens.
  5. **6×6 Endgame:** No piece may move to or through collapsed squares, castling is disabled, and checkmate, stalemate, and insufficient material are re-evaluated immediately after collapse and on every subsequent move.
- **Normal Chess (`standard`):**
  - Classic 8×8 chess with no board collapse past move 10, castling preserved throughout the game, and standard pawn promotion on ranks `8` (White) and `1` (Black).

---

## Features

- **Online Multiplayer via Share Links:** Create a room in either Collapse or Normal mode and share `/game/<CODE>` (also supports `/?game=<CODE>` and `/#/game/<CODE>`). Friends join seamlessly via silent Firebase Anonymous Auth or Google Sign-In.
- **Real-Time Sync & Match Lifecycle:** Powered by Cloud Firestore transactions and listeners with presence heartbeats, draw offers, resignations, clock timeouts, and mode-preserving rematches.
- **Local Pass & Play:** Play two-player Collapse Chess or Normal Chess on a single device with optional automatic board flipping between turns.
- **Flexible Time Controls:** Presets (`1 min`, `3 | 2`, `5 min`, `10 min`, `15 | 10`, `30 min`, `No limit`) plus custom base minutes (`1–180`) and per-move increment (`0–60s`).
- **6 Board Themes ("Plates"):** `Classic`, `Walnut`, `Ocean Slate`, `Chalk Slate`, `Emerald`, and `Obsidian`.
- **4 Collapse Animations:** `Brittle Chalk`, `Sinking Slate`, `Shatter Burst`, and `Simple Drop`, plus interactive home-screen collapse preview.
- **Synthesized Web Audio:** Crisp move, capture, check, promotion, warning, collapse, and clock sound effects generated via the Web Audio API with zero external audio files.
- **Move History, PGN Export & Match Stats:** Step back through any ply, copy sanitized PGN notation (tagged with the game variant), and track local match history and collapse-win statistics.

---

## Tech Stack

- **Frontend:** React 19, TypeScript, Vite 8, Tailwind CSS v4
- **Chess Engine & UI:** `chess.js`, `react-chessboard`, `lucide-react`
- **Backend / Realtime:** Firebase Authentication & Cloud Firestore
- **Testing & Quality:** Node built-in test runner (`tsx --test`), TypeScript (`tsc --noEmit`), and `@firebase/eslint-plugin-security-rules`

---

## Project Structure

```text
Collapse-Chess/
├── .github/
│   └── workflows/
│       └── ci.yml                  # CI pipeline (typecheck, rules lint, tests, build)
├── docs/
│   └── SECURITY.md                 # Firestore security invariants & adversarial test cases
├── public/
│   └── favicon.ico                 # App icon
├── src/
│   ├── components/                 # UI views, modals, sidebar, clocks, and 8x8/6x6 board
│   │   ├── CollapseBoard.tsx       # Custom board renderer & collapse animations
│   │   ├── ErrorBoundary.tsx       # React error boundary
│   │   ├── GameOverModal.tsx       # End-of-game summary & rematch controls
│   │   ├── GamePanel.tsx           # Move list, collapse countdown, draw/resign actions
│   │   ├── HistoryModal.tsx        # Local match history & stats
│   │   ├── HomeView.tsx            # Lobby, mode selection, time control, theme picker
│   │   ├── Logo.tsx                # Brand mark
│   │   ├── PlayerBar.tsx           # Player name, captured/material delta, live clock
│   │   ├── RulesModal.tsx          # In-app rules breakdown
│   │   ├── SettingsModal.tsx       # Audio, coordinates, animations, collapse style
│   │   ├── Sidebar.tsx             # Desktop sidebar & mobile bottom navigation
│   │   ├── ThemesModal.tsx         # Board plate theme selector
│   │   └── WaitingRoom.tsx         # Shareable room code & invite link view
│   ├── firebase/
│   │   ├── config.ts               # Firebase initialization & Firestore error helper
│   │   └── gameService.ts          # Transactions for create, join, move, draw, rematch
│   ├── game/
│   │   ├── collapse.ts             # Core Collapse Chess rules, FEN helpers & evaluation
│   │   ├── collapse.test.ts        # Unit tests for collapse engine & clocks
│   │   ├── history.ts              # Local match history persistence & stats
│   │   ├── sounds.ts               # Synthesized Web Audio API sound effects
│   │   ├── themes.ts               # Board themes & collapse animation definitions
│   │   ├── timeControl.ts          # Clock presets, formatting & live countdown logic
│   │   └── types.ts                # Shared TypeScript interfaces & settings defaults
│   ├── App.tsx                     # Root application state, routing & match orchestration
│   ├── index.css                   # Tailwind styles, theme variables & collapse keyframes
│   └── main.tsx                    # React entry point
├── .env.example                    # Environment variable template for Firebase config
├── eslint.config.mjs               # ESLint config for Firestore security rules
├── firebase-blueprint.json         # Firestore document schema blueprint
├── firestore.rules                 # Cloud Firestore security rules
├── index.html                      # HTML entry document
├── package.json                    # Scripts and dependencies
├── tsconfig.json                   # TypeScript configuration
└── vite.config.ts                  # Vite configuration
```

---

## Getting Started

### Prerequisites

- **Node.js** 20+ (tested with Node 22/24)
- **npm** 10+

### Installation & Local Development

1. **Clone the repository:**
   ```bash
   git clone https://github.com/bhavyajee2008-beep/Collapse-Chess.git
   cd Collapse-Chess
   ```

2. **Install dependencies:**
   ```bash
   npm install
   ```

3. **Configure Firebase (required for online multiplayer; Local 2-Player works without it):**
   ```bash
   cp .env.example .env.local
   ```
   Fill in your `VITE_FIREBASE_*` values in `.env.local` (never commit `.env.local`), enable **Anonymous** sign-in under **Firebase Console → Authentication → Sign-in method**, and deploy `firestore.rules`.

4. **Start the development server:**
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000) in your browser.

---

## Available Scripts

| Command | Description |
| :--- | :--- |
| `npm run dev` | Start the Vite development server on port `3000` |
| `npm run build` | Build the production bundle into `dist/` |
| `npm run preview` | Preview the production build locally |
| `npm run lint` | Run TypeScript type-checking (`tsc --noEmit`) |
| `npm run lint:rules` | Lint `firestore.rules` with `@firebase/eslint-plugin-security-rules` |
| `npm test` | Run unit tests in `src/game/collapse.test.ts` |
| `npm run clean` | Remove the `dist/` build directory |

---

## Firebase & Security

Online multiplayer state lives at `/games/{gameId}` in Cloud Firestore:

- **Schema:** Documented in [`firebase-blueprint.json`](firebase-blueprint.json).
- **Rules:** Enforced in [`firestore.rules`](firestore.rules) with `request.auth != null` verification (via Firebase Anonymous Auth or Google Auth), strict field allowlists, immutable creator/seat checks, sequential `ply` and turn-parity enforcement, clock anti-cheat bounds, one-way `collapsed` transition, and server timestamp (`request.time`) enforcement.
- **Security Spec:** Full data invariants and adversarial payload protections are detailed in [`docs/SECURITY.md`](docs/SECURITY.md).

### Production Hardening Checklist

- Restrict your Firebase Web API key in **Google Cloud Console → APIs & Services → Credentials** by **HTTP referrers** (your production domain) and **API restrictions** (Identity Toolkit API, Token Service API, Cloud Firestore API).
- Keep all Firebase keys in `.env.local` locally and environment variables in your hosting provider—never commit keys to version control.

---

## Author

Created by **Bhavya Jain**

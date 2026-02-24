# KaishiAI — Japanese Flashcard & Conversation Trainer

A full-stack web app for learning Japanese through Anki-style spaced repetition flashcards and AI-powered conversation practice. Import your existing Anki decks, review with SRS scheduling, and practice speaking with an LLM tutor that adapts to your vocabulary level.

## Features

- **Anki Deck Import** — Upload `.apkg` files (anki2 & anki21b formats). Parses cards, audio, and images automatically.
- **Spaced Repetition Review** — Anki-style Again / Hard / Good / Easy rating with SM-2 scheduling algorithm.
- **Furigana Display** — Ruby annotations shown on the answer side; front side shows kanji only.
- **Audio Playback** — Card pronunciation audio streamed via S3 media proxy.
- **AI Conversation Practice** — Chat with an LLM tutor constrained to your learned vocabulary. Unlocks after reviewing 20+ cards.
- **Text-to-Speech** — Assistant messages are automatically spoken aloud (OpenAI TTS), with speed adjusted by difficulty tier.
- **Voice Input** — Record speech for STT-powered conversation input (OpenAI Whisper).
- **Progress Tracking** — Dashboard with review stats, mastery scores, and daily streaks.

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Framework | Next.js 16 (App Router, Turbopack) |
| UI | React 19, Tailwind CSS 4, Radix UI, Lucide icons |
| State | Zustand, TanStack React Query |
| API | tRPC v11 with superjson |
| Database | PostgreSQL 16 (Prisma ORM) |
| Object Storage | MinIO (S3-compatible) |
| Cache | Redis 7 |
| Auth | NextAuth v5 (Google OAuth or dev bypass) |
| AI | OpenAI (GPT-4o-mini, TTS, Whisper) |
| Anki Parser | sql.js (WASM SQLite) + JSZip |

## Prerequisites

- **Node.js** ≥ 20
- **Docker** (or Podman) for PostgreSQL, MinIO, and Redis
- **OpenAI API key** for conversation, TTS, and STT features

## Quick Start

```bash
# 1. Clone and install
git clone <repo-url> && cd japanese-teacher
npm install

# 2. Start infrastructure (PostgreSQL, MinIO, Redis)
docker compose up -d

# 3. Configure environment
cp .env.example .env.local
# Edit .env.local — set your OPENAI_API_KEY

# 4. Initialize database
npx prisma db push
npx prisma generate

# 5. Seed dev user (required for auth bypass mode)
npx tsx prisma/seed.ts

# 6. Start dev server
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Project Structure

```
src/
├── app/                    # Next.js App Router pages
│   ├── (app)/              # Authenticated routes
│   │   ├── dashboard/      # Stats & overview
│   │   ├── cards/          # Card browser
│   │   ├── import/         # Anki deck upload
│   │   ├── review/         # Flashcard review session
│   │   ├── conversation/   # AI conversation practice
│   │   └── settings/       # User preferences
│   ├── (auth)/             # Login / register
│   └── api/                # API routes (media proxy, voice)
├── components/             # React components
│   ├── conversation/       # Chat UI, scenario selector
│   ├── dashboard/          # Stats widgets
│   ├── flashcard/          # Card display, rating buttons
│   ├── shared/             # Kanji display, loaders
│   └── ui/                 # Radix-based design system
├── hooks/                  # Custom React hooks
├── lib/                    # Shared utilities & constants
├── server/                 # Backend logic
│   ├── auth.ts             # NextAuth config
│   ├── db.ts               # Prisma client
│   ├── trpc/               # tRPC routers & init
│   └── services/           # Business logic
│       ├── anki-parser.ts  # .apkg file parsing
│       ├── scheduling-engine.ts  # SM-2 SRS algorithm
│       ├── media-storage.ts     # S3 upload/stream
│       ├── llm-conversation.ts  # Conversation AI
│       ├── llm-evaluator.ts     # Card evaluation
│       ├── text-to-speech.ts    # OpenAI TTS
│       ├── speech-to-text.ts    # OpenAI Whisper
│       └── vocabulary-manager.ts # Tier & whitelist logic
├── stores/                 # Zustand stores
└── types/                  # TypeScript type definitions
```

## Scripts

| Command | Description |
|---------|-------------|
| `npm run dev` | Start dev server (Turbopack) |
| `npm run build` | Production build |
| `npm run setup` | One-command: docker up + db push + generate |
| `npm run docker:up` | Start infra containers |
| `npm run docker:down` | Stop infra containers |
| `npm run docker:reset` | Destroy volumes and restart fresh |
| `npm run db:push` | Push Prisma schema to database |
| `npm run db:studio` | Open Prisma Studio GUI |
| `npm run db:seed` | Seed the dev user |

## Environment Variables

See [.env.example](.env.example) for all variables. Key ones:

| Variable | Required | Description |
|----------|----------|-------------|
| `DATABASE_URL` | Yes | PostgreSQL connection string |
| `OPENAI_API_KEY` | Yes | OpenAI API key (conversation, TTS, STT) |
| `AUTH_BYPASS` | Dev | Set `"true"` to skip login |
| `S3_ENDPOINT` | Yes | MinIO/S3 endpoint URL |
| `REDIS_URL` | Yes | Redis connection string |

## How It Works

### Flashcard Review
1. Import an Anki `.apkg` deck → cards, audio, and images are parsed and stored
2. Start a review session → cards are selected by SRS scheduling (new + due cards)
3. See the kanji on the front → tap to reveal reading, meaning, and audio
4. Rate **Again / Hard / Good / Easy** → SM-2 algorithm schedules the next review

### Conversation Practice
1. Review 20+ cards to unlock Tier 1 conversations
2. Choose a scenario (greetings, shopping, etc.)
3. The AI responds using **only your learned vocabulary**
4. Each response is spoken aloud via TTS — practice listening comprehension
5. Type or use voice input to reply in Japanese

## License

Private — all rights reserved.

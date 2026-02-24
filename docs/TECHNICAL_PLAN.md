# Technical Implementation Plan — KaishiAI

> Companion document to [PRD.md](./PRD.md)

---

## 1. Project Structure

```
japanese-teacher/
├── docs/
│   ├── PRD.md
│   └── TECHNICAL_PLAN.md
│
├── src/
│   ├── app/                          # Next.js App Router
│   │   ├── layout.tsx                # Root layout (providers, auth)
│   │   ├── page.tsx                  # Landing page
│   │   ├── globals.css
│   │   │
│   │   ├── (auth)/                   # Auth route group
│   │   │   ├── login/page.tsx
│   │   │   ├── register/page.tsx
│   │   │   └── layout.tsx
│   │   │
│   │   ├── (app)/                    # Authenticated app route group
│   │   │   ├── layout.tsx            # App shell (sidebar, nav)
│   │   │   ├── dashboard/page.tsx    # Progress dashboard
│   │   │   ├── import/page.tsx       # Deck import wizard
│   │   │   ├── cards/
│   │   │   │   ├── page.tsx          # Card browser
│   │   │   │   └── [id]/page.tsx     # Individual card detail
│   │   │   ├── review/
│   │   │   │   ├── page.tsx          # Review session
│   │   │   │   └── complete/page.tsx # Session summary
│   │   │   ├── conversation/
│   │   │   │   ├── page.tsx          # Conversation lobby (scenario select)
│   │   │   │   └── [sessionId]/page.tsx  # Active conversation
│   │   │   └── settings/page.tsx
│   │   │
│   │   └── api/                      # API Routes
│   │       ├── auth/[...nextauth]/route.ts
│   │       ├── trpc/[trpc]/route.ts  # tRPC handler
│   │       ├── import/route.ts       # File upload endpoint
│   │       └── voice/
│   │           ├── stt/route.ts      # Speech-to-text (Whisper)
│   │           └── tts/route.ts      # Text-to-speech
│   │
│   ├── server/                       # Server-side logic
│   │   ├── trpc/
│   │   │   ├── router.ts            # Root tRPC router
│   │   │   ├── context.ts           # tRPC context (auth, db)
│   │   │   └── routers/
│   │   │       ├── cards.ts          # Card CRUD + browse
│   │   │       ├── review.ts         # Review session management
│   │   │       ├── scheduling.ts     # Dynamic SRS scheduling
│   │   │       ├── conversation.ts   # Conversation management
│   │   │       ├── progress.ts       # Stats + dashboard data
│   │   │       └── user.ts           # User settings
│   │   │
│   │   ├── services/
│   │   │   ├── apkg-parser.ts        # .apkg file parsing (JSZip + sql.js)
│   │   │   ├── media-storage.ts      # Media upload to R2/S3
│   │   │   ├── llm-evaluator.ts      # LLM card evaluation
│   │   │   ├── llm-conversation.ts   # LLM conversation engine
│   │   │   ├── scheduling-engine.ts  # Dynamic SRS algorithm
│   │   │   ├── vocabulary-manager.ts # Vocabulary whitelist for conversations
│   │   │   ├── speech-to-text.ts     # Whisper API integration
│   │   │   └── text-to-speech.ts     # TTS integration
│   │   │
│   │   └── db/
│   │       ├── schema.prisma         # Prisma schema
│   │       └── seed.ts               # DB seed data
│   │
│   ├── components/
│   │   ├── ui/                       # shadcn/ui components
│   │   ├── flashcard/
│   │   │   ├── FlashcardDisplay.tsx  # Card front/back with image + audio
│   │   │   ├── ReadingInput.tsx      # Hiragana input with romaji conversion
│   │   │   ├── MeaningInput.tsx      # English meaning input
│   │   │   ├── SentenceInput.tsx     # Sentence production input
│   │   │   ├── EvaluationFeedback.tsx # LLM feedback display
│   │   │   └── ReviewProgress.tsx    # Session progress bar
│   │   ├── conversation/
│   │   │   ├── ChatInterface.tsx     # Chat UI with messages
│   │   │   ├── VoiceRecorder.tsx     # Mic input button + recording
│   │   │   ├── AudioPlayer.tsx       # TTS playback
│   │   │   ├── FuriganaText.tsx      # Japanese text with furigana
│   │   │   └── ScenarioSelector.tsx  # Conversation scenario picker
│   │   ├── dashboard/
│   │   │   ├── MasteryHeatmap.tsx    # Calendar heatmap
│   │   │   ├── ProgressCards.tsx     # Stat cards (new/learning/review/mastered)
│   │   │   ├── StreakCounter.tsx     # Daily streak
│   │   │   └── ConversationStats.tsx
│   │   ├── import/
│   │   │   ├── FileUploader.tsx      # Drag-drop .apkg upload
│   │   │   ├── ImportProgress.tsx    # Import progress bar
│   │   │   └── ImportSummary.tsx     # Post-import summary
│   │   └── shared/
│   │       ├── AppShell.tsx          # Sidebar + header layout
│   │       ├── KanjiDisplay.tsx      # Large kanji character display
│   │       └── LoadingStates.tsx
│   │
│   ├── hooks/
│   │   ├── useReviewSession.ts       # Review session state machine
│   │   ├── useVoiceRecorder.ts       # Mic recording hook
│   │   ├── useSpeechRecognition.ts   # Web Speech API hook
│   │   ├── useAudioPlayback.ts       # Audio playback controls
│   │   └── useKeyboardShortcuts.ts   # Keyboard navigation
│   │
│   ├── stores/
│   │   ├── review-store.ts           # Zustand: review session state
│   │   └── conversation-store.ts     # Zustand: conversation state
│   │
│   ├── lib/
│   │   ├── utils.ts                  # General utilities
│   │   ├── constants.ts              # App constants
│   │   ├── romaji-to-hiragana.ts     # Romaji → Hiragana converter
│   │   └── furigana-parser.ts        # Parse furigana from text
│   │
│   └── types/
│       ├── card.ts                   # Card-related types
│       ├── review.ts                 # Review session types
│       ├── conversation.ts           # Conversation types
│       └── scheduling.ts             # Scheduling algorithm types
│
├── prisma/
│   ├── schema.prisma                 # → symlink or copy from src/server/db
│   └── migrations/
│
├── public/
│   ├── fonts/
│   └── images/
│
├── tests/
│   ├── unit/
│   │   ├── scheduling-engine.test.ts
│   │   ├── apkg-parser.test.ts
│   │   └── romaji-to-hiragana.test.ts
│   ├── integration/
│   │   ├── review-flow.test.ts
│   │   └── import-flow.test.ts
│   └── e2e/
│       └── full-learning-loop.test.ts
│
├── .env.example
├── .env.local
├── .gitignore
├── next.config.ts
├── tailwind.config.ts
├── tsconfig.json
├── package.json
└── README.md
```

---

## 2. Key Technical Decisions

### 2.1 Why Next.js (not separate FE/BE)?

- **Co-location**: API routes live next to pages → faster iteration for a small team
- **Server Components**: Heavy card data can be loaded server-side, reducing client bundle
- **Streaming**: LLM responses can be streamed via Server-Sent Events in API routes
- **Deployment**: Single Vercel deploy for everything

### 2.2 Why tRPC (not REST)?

- **End-to-end type safety**: Change a DB field → instant TypeScript errors in the frontend
- **No code generation**: Unlike GraphQL, zero build step
- **React Query integration**: Built-in caching, optimistic updates, perfect for review sessions

### 2.3 Why Prisma (not Drizzle)?

- **Mature migration system**: Critical for a schema that will evolve quickly
- **JSONB support**: Needed for flexible fields (error_patterns, llm_evaluation)
- **Type safety**: Generated types from schema → used throughout the app

### 2.4 LLM Strategy — Cost Optimization

| Operation | Model | Est. Cost/Call | Daily Calls (100 users) | Daily Cost |
|---|---|---|---|---|
| Card evaluation | GPT-4o-mini | $0.001 | 5,000 | $5.00 |
| Sentence evaluation | GPT-4o-mini | $0.002 | 1,000 | $2.00 |
| Conversation turn | GPT-4o | $0.008 | 3,000 | $24.00 |
| Whisper STT | Whisper-1 | $0.006/min | 500 min | $3.00 |
| TTS | OpenAI TTS | $0.015/1K chars | 200K chars | $3.00 |
| **Total** | | | | **~$37/day** |

At 100 users → $0.37/user/day → $11.10/user/month → Pro at $9.99 needs 60%+ margin on LLM costs. **Mitigation**: Aggressive caching of common evaluations, GPT-4o-mini for simpler conversation turns, free tier limits.

---

## 3. Prisma Schema

```prisma
generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}

model User {
  id            String    @id @default(cuid())
  email         String    @unique
  name          String?
  passwordHash  String?
  image         String?
  tier          Tier      @default(FREE)
  createdAt     DateTime  @default(now())
  updatedAt     DateTime  @updatedAt

  accounts      Account[]
  decks         Deck[]
  reviewSessions ReviewSession[]
  conversationSessions ConversationSession[]
  dailyStats    DailyStats[]
}

model Account {
  id                String  @id @default(cuid())
  userId            String
  type              String
  provider          String
  providerAccountId String
  refresh_token     String?
  access_token      String?
  expires_at        Int?
  token_type        String?
  scope             String?
  id_token          String?

  user User @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@unique([provider, providerAccountId])
}

model Deck {
  id          String   @id @default(cuid())
  userId      String
  name        String
  sourceFile  String
  totalCards  Int
  importedAt  DateTime @default(now())

  user  User   @relation(fields: [userId], references: [id], onDelete: Cascade)
  cards Card[]

  @@index([userId])
}

model Card {
  id                  String  @id @default(cuid())
  deckId              String
  kanji               String
  reading             String   // hiragana
  meaning             String
  exampleSentence     String?
  exampleTranslation  String?
  imageUrl            String?
  audioUrl            String?
  tags                String[] // PostgreSQL array
  sortOrder           Int

  deck     Deck          @relation(fields: [deckId], references: [id], onDelete: Cascade)
  progress CardProgress?
  reviewLogs ReviewLog[]
  conversationVocabUsages ConversationVocabUsage[]

  @@index([deckId])
  @@index([kanji])
}

model CardProgress {
  id              String    @id @default(cuid())
  cardId          String    @unique
  state           CardState @default(NEW)
  easeFactor      Float     @default(2.5)
  intervalDays    Float     @default(0)
  nextReviewAt    DateTime  @default(now())
  reviewCount     Int       @default(0)
  llmMasteryScore Int       @default(0)   // 0-100
  readingAccuracy Int       @default(0)   // 0-100
  meaningAccuracy Int       @default(0)   // 0-100
  productionScore Int       @default(0)   // 0-100
  avgResponseMs   Int       @default(0)
  errorPatterns   Json      @default("[]") // JSONB
  lastReviewedAt  DateTime?

  card Card @relation(fields: [cardId], references: [id], onDelete: Cascade)

  @@index([nextReviewAt])
  @@index([state])
}

model ReviewSession {
  id            String   @id @default(cuid())
  userId        String
  startedAt     DateTime @default(now())
  endedAt       DateTime?
  cardsReviewed Int      @default(0)
  accuracyRate  Float?

  user       User        @relation(fields: [userId], references: [id], onDelete: Cascade)
  reviewLogs ReviewLog[]

  @@index([userId])
}

model ReviewLog {
  id             String       @id @default(cuid())
  sessionId      String
  cardId         String
  responseType   ResponseType
  userResponse   String
  llmEvaluation  Json          // JSONB: { score, feedback, confusion_pattern }
  score          Int           // 1-5
  responseTimeMs Int
  createdAt      DateTime     @default(now())

  session ReviewSession @relation(fields: [sessionId], references: [id], onDelete: Cascade)
  card    Card          @relation(fields: [cardId], references: [id], onDelete: Cascade)

  @@index([sessionId])
  @@index([cardId])
}

model ConversationSession {
  id              String   @id @default(cuid())
  userId          String
  scenario        String
  difficultyTier  Int      @default(1)
  startedAt       DateTime @default(now())
  endedAt         DateTime?

  user     User      @relation(fields: [userId], references: [id], onDelete: Cascade)
  messages Message[]
  vocabUsages ConversationVocabUsage[]

  @@index([userId])
}

model Message {
  id                    String   @id @default(cuid())
  conversationSessionId String
  role                  MessageRole
  contentText           String
  contentAudioUrl       String?
  pronunciationFeedback Json?     // JSONB
  createdAt             DateTime @default(now())

  conversationSession ConversationSession @relation(fields: [conversationSessionId], references: [id], onDelete: Cascade)

  @@index([conversationSessionId])
}

model ConversationVocabUsage {
  id                    String @id @default(cuid())
  conversationSessionId String
  cardId                String
  usedCorrectly         Boolean
  context               String?

  conversationSession ConversationSession @relation(fields: [conversationSessionId], references: [id], onDelete: Cascade)
  card                Card                @relation(fields: [cardId], references: [id], onDelete: Cascade)

  @@index([conversationSessionId])
  @@index([cardId])
}

model DailyStats {
  id                  String   @id @default(cuid())
  userId              String
  date                DateTime @db.Date
  cardsReviewed       Int      @default(0)
  cardsMastered       Int      @default(0)
  conversationMinutes Float    @default(0)
  streakCount         Int      @default(0)

  user User @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@unique([userId, date])
  @@index([userId])
}

enum Tier {
  FREE
  PRO
}

enum CardState {
  NEW
  LEARNING
  REVIEW
  MASTERED
}

enum ResponseType {
  READING
  MEANING
  SENTENCE
}

enum MessageRole {
  USER
  ASSISTANT
  SYSTEM
}
```

---

## 4. Key Implementation Details

### 4.1 .apkg Parser (`apkg-parser.ts`)

```typescript
// Pseudocode — key steps
import JSZip from 'jszip';
import initSqlJs from 'sql.js';

interface ParsedCard {
  kanji: string;
  reading: string;
  meaning: string;
  exampleSentence?: string;
  exampleTranslation?: string;
  imageFilename?: string;
  audioFilename?: string;
}

export async function parseApkgFile(buffer: ArrayBuffer): Promise<{
  cards: ParsedCard[];
  mediaFiles: Map<string, Blob>;
}> {
  // 1. Unzip
  const zip = await JSZip.loadAsync(buffer);

  // 2. Load SQLite DB
  const SQL = await initSqlJs();
  const dbFile = await zip.file('collection.anki2')?.async('arraybuffer');
  const db = new SQL.Database(new Uint8Array(dbFile!));

  // 3. Parse media mapping
  const mediaJson = await zip.file('media')?.async('text');
  const mediaMap: Record<string, string> = JSON.parse(mediaJson || '{}');

  // 4. Query notes
  const notes = db.exec('SELECT flds, tags FROM notes');
  const cards: ParsedCard[] = notes[0].values.map((row) => {
    const fields = (row[0] as string).split('\x1f'); // Anki field separator
    return {
      kanji: stripHtml(fields[0]),
      reading: stripHtml(fields[1]),
      meaning: stripHtml(fields[2]),
      exampleSentence: stripHtml(fields[3]),
      exampleTranslation: stripHtml(fields[4]),
      imageFilename: extractMediaRef(fields, 'img'),
      audioFilename: extractMediaRef(fields, 'sound'),
    };
  });

  // 5. Extract media blobs
  const mediaFiles = new Map<string, Blob>();
  for (const [numericName, originalName] of Object.entries(mediaMap)) {
    const file = zip.file(numericName);
    if (file) {
      const blob = await file.async('blob');
      mediaFiles.set(originalName, blob);
    }
  }

  return { cards, mediaFiles };
}
```

### 4.2 Scheduling Engine (`scheduling-engine.ts`)

```typescript
interface SchedulingInput {
  currentProgress: CardProgress;
  readingScore: number;     // 0-100
  meaningScore: number;     // 0-100
  productionScore: number;  // 0-100 (0 if not evaluated)
  responseTimeMs: number;
}

interface SchedulingOutput {
  newState: CardState;
  newInterval: number;      // days
  newEaseFactor: number;
  nextReviewAt: Date;
  masteryScore: number;     // 0-100
}

const WEIGHTS = {
  reading: 0.30,
  meaning: 0.30,
  production: 0.25,
  speed: 0.15,
};

const SPEED_THRESHOLDS = {
  excellent: 3000,  // < 3s
  good: 6000,       // < 6s
  slow: 12000,      // < 12s
};

export function calculateSchedule(input: SchedulingInput): SchedulingOutput {
  const { currentProgress, readingScore, meaningScore, productionScore, responseTimeMs } = input;

  // Calculate speed score
  const speedScore = responseTimeMs < SPEED_THRESHOLDS.excellent ? 100
    : responseTimeMs < SPEED_THRESHOLDS.good ? 75
    : responseTimeMs < SPEED_THRESHOLDS.slow ? 50
    : 25;

  // Composite mastery score
  const hasProduction = productionScore > 0;
  const compositeScore = hasProduction
    ? (readingScore * WEIGHTS.reading + meaningScore * WEIGHTS.meaning +
       productionScore * WEIGHTS.production + speedScore * WEIGHTS.speed)
    : (readingScore * 0.40 + meaningScore * 0.40 + speedScore * 0.20);

  // Interval multiplier based on composite score
  let intervalMultiplier: number;
  if (compositeScore >= 90) intervalMultiplier = 2.5;
  else if (compositeScore >= 70) intervalMultiplier = 1.8;
  else if (compositeScore >= 50) intervalMultiplier = 1.0;
  else if (compositeScore >= 30) intervalMultiplier = 0.5;
  else intervalMultiplier = 0; // Reset

  // Calculate new interval
  const baseInterval = Math.max(currentProgress.intervalDays, 1);
  const newInterval = intervalMultiplier === 0 ? 1 : Math.round(baseInterval * intervalMultiplier);

  // Determine state
  let newState: CardState;
  if (compositeScore >= 90 && currentProgress.reviewCount >= 3) {
    newState = 'MASTERED';
  } else if (compositeScore >= 50) {
    newState = 'REVIEW';
  } else {
    newState = 'LEARNING';
  }

  return {
    newState,
    newInterval: Math.min(newInterval, 365), // Cap at 1 year
    newEaseFactor: currentProgress.easeFactor + (compositeScore - 60) * 0.01,
    nextReviewAt: addDays(new Date(), newInterval),
    masteryScore: Math.round(compositeScore),
  };
}
```

### 4.3 LLM Evaluation Prompt Templates

```typescript
// Card evaluation prompt
export const CARD_EVALUATION_PROMPT = `You are a Japanese language evaluation assistant.
Evaluate the learner's response for the flashcard below.
Return ONLY valid JSON matching the schema.

Card:
- Kanji: {{kanji}}
- Expected Reading: {{reading}}
- Expected Meaning: {{meaning}}

Learner's Response:
- Typed Reading: {{userReading}}
- Typed Meaning: {{userMeaning}}
{{#if userSentence}}- Sentence: {{userSentence}}{{/if}}

Evaluate and return:
{
  "reading_score": <0-100>,
  "reading_feedback": "<brief feedback>",
  "meaning_score": <0-100>,
  "meaning_feedback": "<brief feedback>",
  {{#if userSentence}}
  "production_score": <0-100>,
  "production_feedback": "<feedback on grammar, usage, naturalness>",
  {{/if}}
  "confusion_pattern": "<null or pattern name like 'similar_kanji', 'verb_conjugation', 'counter_confusion'>",
  "similar_cards_hint": "<null or suggestion like 'review 走る vs 歩く'>"
}`;

// Conversation system prompt
export const CONVERSATION_SYSTEM_PROMPT = `You are a friendly Japanese conversation partner for a learner.

CRITICAL RULES:
1. You MUST ONLY use vocabulary from the following whitelist. Do NOT use any content word (nouns, verbs, adjectives, adverbs) that is not on this list.
2. You MAY use basic particles (は、が、を、に、で、と、も、の、へ、から、まで、より) and grammar structures freely.
3. You MAY use basic copulas (です、ます forms) freely.
4. If you need a word NOT on the whitelist, rephrase using whitelist words, or introduce it with a brief translation in parentheses.
5. Keep sentences short and natural.
6. After each of your responses, include a hidden JSON block for the system (the user won't see it):
   <!--VOCAB_USAGE:{"words_used": ["食べる", "飲む"], "target_words": ["食べる"]}-->

Learner's vocabulary whitelist:
{{vocabularyList}}

Scenario: {{scenario}}
Difficulty: {{difficultyTier}}

Start the conversation naturally in Japanese. Use simple sentences appropriate for the difficulty level.`;
```

---

## 5. Environment Variables

```bash
# .env.example

# Database
DATABASE_URL="postgresql://user:pass@localhost:5432/kaishiai"

# Auth
NEXTAUTH_SECRET="your-secret-here"
NEXTAUTH_URL="http://localhost:3000"
GOOGLE_CLIENT_ID=""
GOOGLE_CLIENT_SECRET=""

# OpenAI
OPENAI_API_KEY=""

# Object Storage (Cloudflare R2 or AWS S3)
S3_ENDPOINT=""
S3_ACCESS_KEY=""
S3_SECRET_KEY=""
S3_BUCKET_NAME="kaishiai-media"

# Redis (Upstash)
UPSTASH_REDIS_REST_URL=""
UPSTASH_REDIS_REST_TOKEN=""

# Analytics
NEXT_PUBLIC_POSTHOG_KEY=""
SENTRY_DSN=""
```

---

## 6. Development Commands

```bash
# Setup
npx create-next-app@latest . --typescript --tailwind --eslint --app --src-dir
npm install @trpc/server @trpc/client @trpc/react-query @tanstack/react-query
npm install @prisma/client prisma @auth/prisma-adapter next-auth
npm install zustand jszip sql.js openai
npm install -D @types/sql.js vitest @testing-library/react

# Database
npx prisma migrate dev --name init
npx prisma generate
npx prisma studio

# Dev
npm run dev

# Test
npm run test
```

---

## 7. API Endpoints Summary

| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/import` | Upload .apkg file, returns import job ID |
| GET | `/api/trpc/cards.list` | Browse cards with search/filter |
| GET | `/api/trpc/cards.detail` | Single card with progress |
| POST | `/api/trpc/review.startSession` | Begin review session, get due cards |
| POST | `/api/trpc/review.submitResponse` | Submit card response, get LLM evaluation |
| POST | `/api/trpc/review.endSession` | End session, get summary |
| GET | `/api/trpc/scheduling.dueCards` | Get cards due for review |
| POST | `/api/trpc/conversation.start` | Start conversation session |
| POST | `/api/trpc/conversation.sendMessage` | Send message, get AI response |
| POST | `/api/trpc/conversation.end` | End conversation, process vocab feedback |
| POST | `/api/voice/stt` | Whisper speech-to-text |
| POST | `/api/voice/tts` | Text-to-speech |
| GET | `/api/trpc/progress.dashboard` | Dashboard stats |
| GET | `/api/trpc/progress.heatmap` | Mastery heatmap data |

---

## 8. Sprint Breakdown (Detailed)

### Sprint 1 (Week 1-2): Project Foundation
**Goal**: Standing app with auth and DB

- [ ] Initialize Next.js project with TypeScript + Tailwind + shadcn/ui
- [ ] Set up Prisma schema + PostgreSQL (Supabase)
- [ ] Implement NextAuth.js (Google OAuth + email/password)
- [ ] Set up tRPC with React Query
- [ ] Create app shell layout (sidebar navigation)
- [ ] Basic responsive layout
- [ ] CI: ESLint + Prettier + GitHub Actions

**Deliverable**: User can sign up, log in, see empty dashboard

### Sprint 2 (Week 3): Deck Import
**Goal**: User can upload Kaishi .apkg and see cards

- [ ] Build .apkg parser (JSZip + sql.js)
- [ ] Media extraction + upload to object storage
- [ ] File upload UI (drag-drop with progress)
- [ ] Import processing pipeline (background job)
- [ ] Card browser UI (virtual list, search, filters)
- [ ] Card detail view (image, audio, readings)
- [ ] Unit tests for parser

**Deliverable**: User imports Kaishi deck, browses all 1.5k cards

### Sprint 3 (Week 4-5): Flashcard Review Core
**Goal**: Basic review session without LLM

- [ ] Review session state machine (Zustand)
- [ ] Flashcard display component (flip animation, image, audio)
- [ ] Reading input with romaji-to-hiragana conversion
- [ ] Meaning input
- [ ] Basic evaluation (string matching — pre-LLM)
- [ ] Session progress UI
- [ ] Keyboard shortcuts (Space to flip, Enter to submit)
- [ ] Session completion summary

**Deliverable**: User can review cards with basic string-match evaluation

### Sprint 4 (Week 5-6): LLM Evaluation + Dynamic Scheduling
**Goal**: AI evaluates responses and schedules cards dynamically

- [ ] OpenAI integration (structured output, JSON mode)
- [ ] LLM evaluation service (reading + meaning + sentence)
- [ ] Dynamic scheduling engine
- [ ] Evaluation feedback UI (score, feedback, error patterns)
- [ ] Sentence production input (for Review/Mastered cards)
- [ ] Confusion pattern detection + related card grouping
- [ ] LLM response caching (Redis)
- [ ] Unit tests for scheduling algorithm

**Deliverable**: AI evaluates user responses, dynamically schedules cards

### Sprint 5 (Week 7-8): Conversation Engine
**Goal**: Voice-enabled AI conversation using learned vocabulary

- [ ] Vocabulary whitelist manager
- [ ] Conversation LLM engine (vocabulary-constrained prompts)
- [ ] Chat UI (message bubbles, typing indicator)
- [ ] Voice recorder hook (MediaRecorder API)
- [ ] Web Speech API integration (browser STT)
- [ ] Whisper API integration (server STT fallback)
- [ ] OpenAI TTS integration
- [ ] Furigana text rendering component
- [ ] Streaming LLM responses via SSE

**Deliverable**: User can have voice conversations with AI using learned vocabulary

### Sprint 6 (Week 8-9): Feedback Loop + Scenarios
**Goal**: Conversation ↔ flashcard bidirectional feedback

- [ ] Vocabulary usage tracking in conversation
- [ ] Bidirectional scheduling adjustments
- [ ] Conversation scenario system (5 tiers)
- [ ] Scenario selection UI with unlock progress
- [ ] Pronunciation feedback integration
- [ ] Conversation session history

**Deliverable**: Full learning loop — flashcards inform conversations, conversations inform scheduling

### Sprint 7 (Week 10-11): Dashboard + Polish
**Goal**: Progress visibility and UX polish

- [ ] Dashboard: card progress breakdown (new/learning/review/mastered)
- [ ] Mastery heatmap (calendar view)
- [ ] Streak counter + persistence
- [ ] Conversation stats (minutes, vocab usage rate)
- [ ] Onboarding wizard (import → first review → first conversation)
- [ ] Error states and empty states
- [ ] Loading skeletons
- [ ] Performance audit (Core Web Vitals)
- [ ] Responsive design audit

**Deliverable**: Polished app with full dashboard

### Sprint 8 (Week 12): Launch Prep
**Goal**: Production-ready deployment

- [ ] Stripe integration (free/pro tiers)
- [ ] Rate limiting (Upstash)
- [ ] Posthog analytics events
- [ ] Sentry error monitoring
- [ ] Landing page (hero, features, pricing)
- [ ] SEO meta tags
- [ ] Privacy policy + ToS pages
- [ ] Beta test with 20-50 users
- [ ] Performance + security audit
- [ ] Production deployment (Vercel)

**Deliverable**: Live product ready for public launch
```

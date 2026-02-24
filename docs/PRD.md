# PRD: KaishiAI — LLM-Powered Japanese Flashcard & Conversation Trainer

> **Version:** 1.0 · **Date:** 2026-02-24 · **Status:** Draft  
> **Product Owner:** TBD · **Engineering Lead:** TBD

---

## 1. Executive Summary

**KaishiAI** is a web application that transforms the popular Kaishi 1.5k Anki deck into an AI-native learning experience. Users import their Kaishi deck (with images, readings, audio), review cards via LLM-evaluated flashcards that replace static SRS with dynamic difficulty assessment, and then practice real Japanese conversation with an AI tutor that exclusively uses vocabulary the learner has already studied — creating a tight recognition → production learning loop that accelerates fluency.

**North Star Metric:** *Cards reaching "mastered" status 40% faster than traditional SRS scheduling, measured by time-to-mastery per card.*

---

## 2. The Problem / Jobs-To-Be-Done (JTBD)

### User Pain Points

| # | Pain Point | Current Workaround | Severity |
|---|---|---|---|
| 1 | Anki's SM-2/FSRS algorithm relies on self-reported recall — users over/under-rate themselves, leading to inefficient scheduling | None — users just accept inaccurate intervals | **High** |
| 2 | Flashcard recognition ≠ production ability. Users "know" a word on a card but can't use it in speech | Separate conversation apps (HelloTalk, iTalki) with no vocabulary alignment | **Critical** |
| 3 | No bridge between vocabulary study and conversation practice — the two activities are completely disconnected | Manual effort to practice specific words in conversation | **High** |
| 4 | Pronunciation practice has no feedback loop | Record yourself and compare (tedious, inaccurate) | **Medium** |

### JTBD Statement

> *When I am studying Japanese vocabulary with the Kaishi deck, I want my review system to truly understand whether I know a word (not just whether I clicked "Good"), and I want to immediately practice using learned words in real conversation, so that I can speak Japanese faster with less wasted review time.*

---

## 3. Business Objective & KPIs

### Business Model
Freemium SaaS — Free tier (50 cards, limited conversations) → Pro tier ($9.99/mo for full deck + unlimited AI conversations).

### Success Metrics

| KPI | Target (MVP, 3mo post-launch) | Measurement |
|---|---|---|
| **Cards to mastery speed** (North Star) | 40% faster vs. Anki SM-2 baseline | A/B test with control group using standard SRS |
| **D7 retention** | ≥ 35% | Analytics |
| **Conversation sessions / user / week** | ≥ 3 | Analytics |
| **Free → Pro conversion** | ≥ 5% | Payment funnel |
| **WAU (Weekly Active Users)** | 2,000 by month 3 | Analytics |
| **NPS** | ≥ 50 | In-app survey |

---

## 4. Target User Persona

| Attribute | Detail |
|---|---|
| **Name** | "Self-Study Sora" |
| **Level** | JLPT N5–N3 (beginner to lower-intermediate) |
| **Behavior** | Studies 15–30 min/day, already uses or has used Anki |
| **Goal** | Conversational fluency, not just test passing |
| **Frustration** | "I've reviewed 1,000 cards but I still can't form a sentence" |
| **Device** | Desktop (primary), Mobile (secondary — future) |

---

## 5. Scope & MVP Definition

### MVP (v1.0) — IN SCOPE

| Feature | Priority | Description |
|---|---|---|
| **F1: Anki Deck Import** | P0 | Import Kaishi 1.5k `.apkg` file; parse cards with fields: kanji, reading (furigana), meaning, example sentence, image, audio |
| **F2: Flashcard Review UI** | P0 | Card display with image, kanji, reading, meaning. Flip interaction. Support keyboard shortcuts |
| **F3: LLM-Dynamic Evaluation** | P0 | Instead of user self-rating, LLM evaluates recall quality via micro-interactions (typing the reading, typing the meaning, using in a sentence). Scheduling adjusts based on LLM-assessed mastery |
| **F4: Dynamic Scheduling Engine** | P0 | Replaces SM-2 with LLM-informed scheduling. Factors: accuracy, response time, production quality, error patterns. Falls back to FSRS if LLM unavailable |
| **F5: Conversation Practice** | P0 | Voice-input (Web Speech API / Whisper) conversation with LLM tutor. Tutor constructs dialogue using ONLY vocabulary from cards the user has studied. Difficulty scales with deck progress |
| **F6: Progress Dashboard** | P1 | Cards learned / in-progress / new. Mastery heatmap. Conversation stats |
| **F7: User Auth** | P1 | Email/password + OAuth (Google). JWT-based sessions |

### OUT OF SCOPE (v1.0)

- Mobile native apps (responsive web only)
- Custom deck creation (import-only for MVP)
- Multiplayer / social features
- Grammar-focused lessons (vocabulary-first approach)
- Offline mode
- Kanji writing practice (stroke order)
- Multiple deck support beyond Kaishi 1.5k

---

## 6. User Flow & Stories

### 6.1 Core User Flow

```
┌─────────────┐     ┌──────────────┐     ┌─────────────────┐     ┌──────────────────┐
│  Import Deck │────▶│ Review Cards │────▶│ LLM Evaluates   │────▶│ Schedule Updated  │
│  (.apkg)     │     │ (Flashcard)  │     │ User's Response  │     │ (Dynamic SRS)     │
└─────────────┘     └──────────────┘     └─────────────────┘     └──────────────────┘
                                                                          │
                                                                          ▼
                                                               ┌──────────────────┐
                                                               │ Conversation      │
                                                               │ Practice (Voice)  │
                                                               │ Using Learned     │
                                                               │ Vocabulary        │
                                                               └──────────────────┘
```

### 6.2 User Stories

#### Epic 1: Deck Import
| ID | Story | Acceptance Criteria |
|---|---|---|
| US-1.1 | As a user, I can upload a Kaishi `.apkg` file so that my existing deck is loaded into the app | - Accepts `.apkg` format<br>- Parses all fields: kanji, reading, meaning, example sentence<br>- Extracts embedded images and audio files<br>- Shows import summary (card count, any errors)<br>- Import completes in < 30s for 1.5k cards |
| US-1.2 | As a user, I can see all imported cards in a browsable list so I can verify the import | - Searchable/filterable card list<br>- Shows card preview with all fields<br>- Pagination or virtual scroll for performance |

#### Epic 2: Flashcard Review
| ID | Story | Acceptance Criteria |
|---|---|---|
| US-2.1 | As a user, I can start a review session with due cards | - Shows cards due for review based on scheduling<br>- Displays front (kanji + image) → flip to reveal back (reading + meaning + example)<br>- Session size: configurable (default 20 cards) |
| US-2.2 | As a user, I am prompted to type the reading (hiragana) of the displayed kanji | - Input field accepts hiragana/romaji (auto-convert)<br>- LLM evaluates correctness including partial credit<br>- Visual feedback (correct/incorrect/partial) |
| US-2.3 | As a user, I am asked to use the word in a sentence so the AI can evaluate my production ability | - Free-text input (Japanese)<br>- LLM evaluates: grammar correctness, word usage accuracy, context appropriateness<br>- Returns score (1-5) with specific feedback<br>- This is optional per card (triggered for cards nearing "mastery") |
| US-2.4 | As a user, I can hear the pronunciation of the word by clicking an audio button | - Plays embedded audio from deck<br>- Fallback: TTS via Web Speech API |

#### Epic 3: LLM-Dynamic Scheduling
| ID | Story | Acceptance Criteria |
|---|---|---|
| US-3.1 | As a user, my review intervals are automatically set based on AI evaluation — I never manually rate difficulty | - No "Again/Hard/Good/Easy" buttons<br>- Interval calculated from: reading accuracy, meaning accuracy, sentence production quality, response time<br>- Card states: New → Learning → Review → Mastered<br>- Mastered = consistently correct across all evaluation types over 3+ reviews |
| US-3.2 | As a user, the system identifies my weak patterns and adjusts accordingly | - LLM detects confusion patterns (e.g., similar kanji, similar readings)<br>- Groups related problem cards for focused review<br>- Adjusts scheduling to increase exposure to weak areas |

#### Epic 4: Conversation Practice
| ID | Story | Acceptance Criteria |
|---|---|---|
| US-4.1 | As a user, I can start a voice conversation with the AI tutor after studying cards | - Accessible after reviewing ≥ 10 cards in current session OR having ≥ 20 learned cards total<br>- Voice input via browser microphone (Web Speech API for STT, or Whisper API)<br>- AI responds in Japanese with English translation toggle<br>- AI ONLY uses vocabulary from user's learned/reviewing cards |
| US-4.2 | As a user, the conversation topics and complexity match my current vocabulary level | - Conversation scenarios generated from learned vocabulary<br>- Difficulty tiers: Basic (greetings, self-intro), Intermediate (daily life, shopping), Advanced (opinions, storytelling)<br>- Tier unlocked based on cards mastered count |
| US-4.3 | As a user, I receive pronunciation feedback during conversation | - Speech-to-text compared against expected pronunciation<br>- Feedback on specific mora/sounds that were unclear<br>- Gentle correction integrated into conversation flow |
| US-4.4 | As a user, words I struggle with in conversation feed back into my flashcard schedule | - If user fails to produce a word in conversation, that card's interval is shortened<br>- If user correctly uses a "review" card in conversation, interval is extended<br>- Bidirectional feedback loop between flashcards ↔ conversation |

#### Epic 5: Progress & Dashboard
| ID | Story | Acceptance Criteria |
|---|---|---|
| US-5.1 | As a user, I can see my overall learning progress | - Total cards: new / learning / review / mastered<br>- Daily streak counter<br>- Mastery heatmap (calendar view)<br>- Estimated time to complete deck |
| US-5.2 | As a user, I can see my conversation practice stats | - Total conversation minutes<br>- Vocabulary usage rate (% of learned words used in conversation)<br>- Pronunciation accuracy trend |

---

## 7. System Architecture

### 7.1 High-Level Architecture

```
┌─────────────────────────────────────────────────────────┐
│                    Frontend (Next.js)                     │
│  ┌───────────┐ ┌──────────┐ ┌───────────┐ ┌──────────┐ │
│  │ Deck      │ │ Review   │ │ Convo     │ │ Dashboard│ │
│  │ Import    │ │ Session  │ │ Practice  │ │          │ │
│  └───────────┘ └──────────┘ └───────────┘ └──────────┘ │
│                 Web Speech API / MediaRecorder            │
└──────────────────────┬──────────────────────────────────┘
                       │ REST + WebSocket
                       ▼
┌─────────────────────────────────────────────────────────┐
│                   Backend (Node.js / Next.js API)        │
│  ┌───────────┐ ┌──────────────┐ ┌────────────────────┐ │
│  │ Deck      │ │ Scheduling   │ │ Conversation       │ │
│  │ Parser    │ │ Engine       │ │ Engine             │ │
│  │ (.apkg)   │ │ (LLM-SRS)   │ │ (LLM + STT/TTS)   │ │
│  └───────────┘ └──────────────┘ └────────────────────┘ │
└────────┬─────────────┬──────────────────┬───────────────┘
         │             │                  │
         ▼             ▼                  ▼
┌──────────────┐ ┌───────────┐  ┌─────────────────┐
│  PostgreSQL  │ │   Redis   │  │  OpenAI API      │
│  (Cards,     │ │  (Session │  │  - GPT-4o (eval) │
│   Users,     │ │   cache)  │  │  - Whisper (STT) │
│   Progress)  │ │           │  │  - TTS API       │
└──────────────┘ └───────────┘  └─────────────────┘
```

### 7.2 Tech Stack

| Layer | Technology | Rationale |
|---|---|---|
| **Frontend** | Next.js 15 (App Router) + React 19 + TypeScript | SSR for SEO, App Router for layouts, React Server Components for performance |
| **Styling** | Tailwind CSS + shadcn/ui | Rapid UI development, accessible components |
| **State** | Zustand | Lightweight, no boilerplate, perfect for review session state |
| **Backend** | Next.js API Routes + tRPC | Type-safe API, co-located with frontend, fast iteration |
| **Database** | PostgreSQL (via Prisma ORM) | Relational data (users, cards, reviews), JSONB for flexible card fields |
| **Cache** | Redis (Upstash) | Session cache, rate limiting, real-time conversation state |
| **Auth** | NextAuth.js v5 | OAuth + credentials, JWT sessions |
| **LLM** | OpenAI GPT-4o-mini (eval) / GPT-4o (conversation) | Cost-effective evaluation, high-quality conversation |
| **STT** | Web Speech API (free) → Whisper API (fallback) | Browser-native first, API fallback for accuracy |
| **TTS** | OpenAI TTS API / Web Speech API | Natural Japanese pronunciation |
| **File Parsing** | Custom `.apkg` parser (SQLite + ZIP extraction) | Anki packages are ZIP files containing SQLite DB + media |
| **Hosting** | Vercel (frontend) + Supabase (DB) + Upstash (Redis) | Serverless, auto-scaling, generous free tiers |
| **Monitoring** | Posthog (analytics) + Sentry (errors) | Product analytics + error tracking |

### 7.3 Data Model (Core Entities)

```
User
├── id (uuid)
├── email
├── name
├── created_at
├── subscription_tier (free | pro)
│
├── Deck[] ──────────────────────┐
│   ├── id                       │
│   ├── name                     │
│   ├── source_file              │
│   ├── total_cards              │
│   ├── imported_at              │
│   │                            │
│   └── Card[]                   │
│       ├── id                   │
│       ├── kanji                │
│       ├── reading (hiragana)   │
│       ├── meaning (English)    │
│       ├── example_sentence     │
│       ├── example_translation  │
│       ├── image_url            │
│       ├── audio_url            │
│       ├── tags[]               │
│       ├── sort_order           │
│       │                        │
│       └── CardProgress         │
│           ├── state (new|learning|review|mastered)
│           ├── ease_factor       │
│           ├── interval_days     │
│           ├── next_review_at    │
│           ├── review_count      │
│           ├── llm_mastery_score (0-100)
│           ├── reading_accuracy  (0-100)
│           ├── meaning_accuracy  (0-100)
│           ├── production_score  (0-100)
│           ├── avg_response_ms   │
│           ├── error_patterns[]  (JSONB)
│           └── last_reviewed_at  │
│
├── ReviewSession[]
│   ├── id
│   ├── started_at
│   ├── ended_at
│   ├── cards_reviewed
│   ├── accuracy_rate
│   │
│   └── ReviewLog[]
│       ├── card_id
│       ├── response_type (reading|meaning|sentence)
│       ├── user_response
│       ├── llm_evaluation (JSONB)
│       ├── score (1-5)
│       ├── response_time_ms
│       └── created_at
│
├── ConversationSession[]
│   ├── id
│   ├── scenario
│   ├── difficulty_tier
│   ├── started_at
│   ├── ended_at
│   ├── vocabulary_used[] (card_ids)
│   ├── pronunciation_scores[]
│   │
│   └── Message[]
│       ├── role (user|assistant)
│       ├── content_text
│       ├── content_audio_url
│       ├── vocabulary_detected[] (card_ids)
│       ├── pronunciation_feedback (JSONB)
│       └── created_at
│
└── DailyStats[]
    ├── date
    ├── cards_reviewed
    ├── cards_mastered
    ├── conversation_minutes
    ├── streak_count
    └── xp_earned
```

---

## 8. LLM-Dynamic Scheduling Algorithm

### 8.1 How It Differs from Traditional SRS

| Aspect | Traditional SRS (SM-2/FSRS) | KaishiAI Dynamic SRS |
|---|---|---|
| **Input** | User self-rates (Again/Hard/Good/Easy) | LLM evaluates multiple response dimensions |
| **Dimensions** | Single binary (knew it / didn't) | Reading accuracy, meaning accuracy, production quality, response speed, error patterns |
| **Adaptation** | Fixed formula with ease factor | LLM analyzes error patterns, adjusts per-dimension |
| **Mastery** | Arbitrary interval threshold | Must demonstrate recognition AND production ability |
| **Cross-card** | Cards scheduled independently | LLM identifies confusion pairs and groups them |

### 8.2 Evaluation Flow Per Card

```
1. Show card front (kanji + image)
2. User types reading (hiragana)         → LLM scores reading_accuracy (0-100)
3. User types meaning (English)          → LLM scores meaning_accuracy (0-100)
4. [If card is in Review/Mastered state]
   User writes sentence using the word   → LLM scores production_quality (0-100)
5. Response time is recorded              → Normalized to speed_score (0-100)

Composite Score = weighted average:
  - reading_accuracy:   30%
  - meaning_accuracy:   30%
  - production_quality: 25% (0 if not prompted)
  - speed_score:        15%

Scheduling Decision:
  score ≥ 90  → interval × 2.5 (strong mastery signal)
  score 70-89 → interval × 1.8 (good, keep going)
  score 50-69 → interval × 1.0 (stalled, same interval)
  score 30-49 → interval × 0.5 (struggling, review sooner)
  score < 30  → interval = 1 day (reset to learning)
```

### 8.3 LLM Evaluation Prompt Strategy

The LLM evaluation uses **structured output** (JSON mode) for consistency:

```
System: You are a Japanese language evaluation assistant. Evaluate the 
learner's response for the flashcard below. Return JSON only.

Card: {kanji: "食べる", reading: "たべる", meaning: "to eat"}
Learner typed reading: "たべろ"
Learner typed meaning: "to eat"

Evaluate:
{
  "reading_score": 75,
  "reading_feedback": "Close — you wrote the imperative form たべろ instead of dictionary form たべる",
  "meaning_score": 100,
  "meaning_feedback": "Perfect",
  "confusion_pattern": "verb_conjugation_confusion",
  "similar_cards_to_review": []
}
```

---

## 9. Conversation Engine Design

### 9.1 Vocabulary-Constrained Dialogue

The conversation engine operates under a **critical constraint**: it must ONLY use vocabulary the learner has studied. This is achieved via:

1. **Vocabulary Whitelist**: Before each conversation, query all cards with state ∈ {learning, review, mastered}
2. **System Prompt Injection**: The LLM system prompt includes the full vocabulary list and strict instructions to only use those words
3. **Post-Generation Validation**: After LLM generates a response, validate all content words against the whitelist. If violations found, regenerate with stricter prompt
4. **Scaffolding**: For words not in the learner's vocabulary but essential for a sentence, provide inline furigana + translation

### 9.2 Conversation Scenarios (Unlocked by Progress)

| Tier | Unlock Condition | Scenarios |
|---|---|---|
| **Tier 1: Basics** | ≥ 20 cards learned | Self-introduction, greetings, numbers, time |
| **Tier 2: Daily Life** | ≥ 100 cards learned | Shopping, restaurant, directions, weather |
| **Tier 3: Social** | ≥ 300 cards learned | Hobbies, family, making plans, opinions |
| **Tier 4: Storytelling** | ≥ 700 cards learned | Describe experiences, tell stories, discuss topics |
| **Tier 5: Free Talk** | ≥ 1200 cards learned | Open conversation on any topic within vocabulary |

### 9.3 Voice Pipeline

```
User speaks → Browser MediaRecorder API → Audio blob
  → Web Speech API (browser STT) OR Whisper API (server STT)
  → Japanese text
  → LLM processes + generates response
  → OpenAI TTS API generates audio
  → Plays in browser + shows text with furigana
```

### 9.4 Bidirectional Feedback Loop

```
Conversation Performance ──────────► Card Scheduling
  - User correctly uses a word      → Extend that card's interval
  - User fails to recall a word     → Shorten that card's interval
  - User mispronounces a word       → Flag for pronunciation focus

Card Mastery Level ────────────────► Conversation Complexity
  - More mastered cards              → Unlock harder scenarios
  - Specific word categories learned → Enable topic-specific conversations
```

---

## 10. Anki .apkg Import — Technical Detail

### 10.1 File Structure

An `.apkg` file is a ZIP archive containing:
- `collection.anki2` — SQLite database with card data
- `media` — JSON mapping of filename → media files
- `0`, `1`, `2`... — Media files (images, audio) with numeric names

### 10.2 Parsing Strategy

```
1. Unzip .apkg in memory (JSZip)
2. Read collection.anki2 with sql.js (SQLite in WASM)
3. Query `notes` table → extract fields by note type
4. Parse Kaishi field mapping:
   - Field 0: Expression (kanji)
   - Field 1: Reading (hiragana)
   - Field 2: Meaning
   - Field 3: Example sentence
   - Field 4: Example translation
   - (Image/audio referenced in HTML fields via [sound:filename.mp3] / <img>)
5. Extract media files → upload to object storage (S3/Cloudflare R2)
6. Create Card records in database with media URLs
```

---

## 11. Risks & Mitigations

| # | Risk | Likelihood | Impact | Mitigation |
|---|---|---|---|---|
| 1 | **LLM latency** slows down review flow | High | High | Use GPT-4o-mini for eval (faster/cheaper). Batch evaluations. Show feedback asynchronously while next card loads |
| 2 | **LLM cost** per user is unsustainable | Medium | High | GPT-4o-mini eval: ~$0.002/card. Cache common evaluations. Set daily limits on free tier. Monitor cost per user |
| 3 | **Voice recognition** poor for Japanese learners | High | Medium | Use Whisper API as fallback (much better for non-native speakers). Always allow text input as alternative |
| 4 | **Vocabulary-constrained conversation** feels unnatural | Medium | Medium | Allow scaffolded introduction of new words with translations. Let AI be slightly flexible with function words (particles, etc.) |
| 5 | **Kaishi deck format changes** break parser | Low | Medium | Version-specific parser with format detection. Manual fallback mapping UI |
| 6 | **User expects Anki features** (custom decks, add-ons) | Medium | Low | Clear positioning as "Kaishi-first" tool, not Anki replacement. Roadmap transparency |

---

## 12. MVP Development Phases & Timeline

### Phase 1: Foundation (Weeks 1–3)
- [ ] Project scaffolding (Next.js + Prisma + Postgres + Auth)
- [ ] Database schema and migrations
- [ ] User authentication (email + Google OAuth)
- [ ] `.apkg` file parser with media extraction
- [ ] Card import pipeline with object storage
- [ ] Card browser UI (list + search)

### Phase 2: Flashcard Review Engine (Weeks 4–6)
- [ ] Review session UI (card display, flip, audio playback)
- [ ] Reading input with hiragana/romaji conversion
- [ ] Meaning input evaluation
- [ ] LLM evaluation integration (structured output)
- [ ] Dynamic scheduling engine
- [ ] Review session state management
- [ ] Keyboard shortcuts (flip, next, play audio)

### Phase 3: Conversation Practice (Weeks 7–9)
- [ ] Voice input pipeline (Web Speech API + Whisper fallback)
- [ ] Vocabulary-constrained conversation engine
- [ ] Conversation UI (chat interface with voice)
- [ ] TTS integration for AI responses
- [ ] Furigana rendering for Japanese text
- [ ] Bidirectional feedback loop (conversation ↔ card scheduling)
- [ ] Conversation scenario system (tier-based unlocking)

### Phase 4: Dashboard & Polish (Weeks 10–11)
- [ ] Progress dashboard (cards, streaks, mastery heatmap)
- [ ] Conversation stats
- [ ] Onboarding flow (deck import wizard)
- [ ] Error handling and edge cases
- [ ] Performance optimization (card pre-loading, LLM response caching)
- [ ] Responsive design pass

### Phase 5: Launch Prep (Week 12)
- [ ] Free/Pro tier implementation (Stripe)
- [ ] Rate limiting and abuse prevention
- [ ] Analytics integration (Posthog)
- [ ] Error monitoring (Sentry)
- [ ] Landing page
- [ ] Beta testing with 20–50 users
- [ ] Launch on ProductHunt / Reddit r/LearnJapanese

---

## 13. Go-To-Market Strategy

### Channels (Ranked by Expected ROI)

| Channel | Action | Expected Impact |
|---|---|---|
| **Reddit** r/LearnJapanese | Launch post + ongoing community engagement | High — direct access to target users |
| **Kaishi community** | Partner with Kaishi deck maintainer for cross-promotion | High — built-in audience |
| **YouTube** | Demo video showing Anki import → AI conversation flow | Medium-High |
| **ProductHunt** | Launch day post | Medium — tech-savvy early adopters |
| **SEO** | Content: "Kaishi 1.5k + AI", "Anki alternative with AI" | Long-term traffic |
| **Twitter/X** | Japanese learning community engagement | Medium |

### Pricing

| Tier | Price | Includes |
|---|---|---|
| **Free** | $0 | 50 cards, 3 conversations/day, basic dashboard |
| **Pro** | $9.99/mo | Full 1.5k deck, unlimited conversations, advanced analytics, priority voice processing |
| **Annual** | $79.99/yr | Pro features, 33% discount |

---

## 14. Future Roadmap (Post-MVP)

| Version | Feature | Business Impact |
|---|---|---|
| v1.1 | Mobile-responsive PWA | +40% addressable market |
| v1.2 | Additional deck support (Core 2.3k, Core 6k) | Retention for advancing users |
| v1.3 | Grammar lessons tied to vocabulary | Deeper engagement |
| v1.4 | Multiplayer conversation practice | Viral growth loop |
| v2.0 | Custom deck creation + community sharing | Platform/marketplace dynamics |
| v2.1 | JLPT mock test mode | Revenue expansion (test prep) |

---

## 15. Open Questions for Stakeholder Review

1. **LLM provider lock-in**: Should we abstract the LLM layer to support Claude/Gemini as alternatives to OpenAI?
2. **Offline capability**: How important is offline flashcard review for MVP? (Adds significant complexity via service workers)
3. **Existing Anki progress**: Should we import the user's existing review history from Anki, or start fresh? (Importing history is complex but reduces friction)
4. **Pronunciation scoring**: Use a dedicated pronunciation scoring API (e.g., SpeechAce) vs. LLM-based evaluation?
5. **Compliance**: GDPR considerations for EU users (voice data storage)?

---

## Appendix A: Competitive Landscape

| Product | Strength | Weakness | Our Advantage |
|---|---|---|---|
| **Anki** | Powerful SRS, huge community | No AI, no conversation, ugly UI | AI evaluation + conversation loop |
| **WaniKani** | Beautiful UX, kanji-focused | No conversation, subscription-only, kanji-only | Vocabulary + conversation integration |
| **Duolingo** | Gamified, accessible | Not serious for Japanese, no SRS depth | Deep SRS + Kaishi deck alignment |
| **Bunpro** | Grammar SRS | Grammar-only, no conversation | Vocabulary-first with production practice |
| **Jalup** | Immersion-based | Expensive, closed ecosystem | Open deck import, AI conversation |

**Our Strategic Moat**: The bidirectional loop between recognition (flashcards) and production (conversation) using the learner's actual vocabulary. No competitor connects these two activities with AI evaluation.

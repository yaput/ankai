import { createTRPCRouter, createCallerFactory } from "./init";
import { cardsRouter } from "./routers/cards";
import { decksRouter } from "./routers/decks";
import { reviewRouter } from "./routers/review";
import { conversationRouter } from "./routers/conversation";
import { progressRouter } from "./routers/progress";
import { settingsRouter } from "./routers/settings";

export const appRouter = createTRPCRouter({
  cards: cardsRouter,
  decks: decksRouter,
  review: reviewRouter,
  conversation: conversationRouter,
  progress: progressRouter,
  settings: settingsRouter,
});

export type AppRouter = typeof appRouter;

/**
 * Server-side caller for tRPC procedures.
 * Useful for server components and API routes.
 */
export const createCaller = createCallerFactory(appRouter);

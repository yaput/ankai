/**
 * tRPC server initialization.
 *
 * Defines the context, base procedures, and middleware.
 */
import { initTRPC, TRPCError } from "@trpc/server";
import superjson from "superjson";
import { ZodError } from "zod";
import { auth } from "@/server/auth";
import { db } from "@/server/db";

/**
 * Context available to all tRPC procedures.
 */
export async function createTRPCContext(opts: { headers: Headers }) {
  const session = await auth();

  return {
    db,
    session,
    headers: opts.headers,
  };
}

export type TRPCContext = Awaited<ReturnType<typeof createTRPCContext>>;

const t = initTRPC.context<TRPCContext>().create({
  transformer: superjson,
  errorFormatter({ shape, error }) {
    return {
      ...shape,
      data: {
        ...shape.data,
        zodError:
          error.cause instanceof ZodError ? error.cause.flatten() : null,
      },
    };
  },
});

/**
 * Reusable callers and middleware
 */
export const createCallerFactory = t.createCallerFactory;
export const createTRPCRouter = t.router;

/**
 * Public procedure — no auth required.
 */
export const publicProcedure = t.procedure;

/**
 * Auth middleware — ensures the user is authenticated.
 */
const enforceAuth = t.middleware(({ ctx, next }) => {
  if (!ctx.session?.user?.id) {
    throw new TRPCError({ code: "UNAUTHORIZED" });
  }

  return next({
    ctx: {
      session: {
        ...ctx.session,
        user: ctx.session.user as typeof ctx.session.user & { id: string },
      },
    },
  });
});

/**
 * Protected procedure — requires authentication.
 */
export const protectedProcedure = t.procedure.use(enforceAuth);

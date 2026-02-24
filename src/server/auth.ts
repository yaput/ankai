import NextAuth, { type Session } from "next-auth";
import Google from "next-auth/providers/google";
import Credentials from "next-auth/providers/credentials";
import { PrismaAdapter } from "@auth/prisma-adapter";
import { db } from "@/server/db";
import { z } from "zod";

// ─── Auth Bypass for local/solo development ─────────────────────────────
// Set AUTH_BYPASS=true in .env.local to skip login entirely.
// A matching user must exist in the DB (run: npx tsx prisma/seed.ts).
const AUTH_BYPASS = process.env.AUTH_BYPASS === "true";
const STATIC_USER_ID = "dev-user-static-001";
const STATIC_USER_EMAIL = "dev@kaishi.local";
const STATIC_USER_NAME = "Dev User";

const STATIC_SESSION: Session = {
  user: {
    id: STATIC_USER_ID,
    email: STATIC_USER_EMAIL,
    name: STATIC_USER_NAME,
    image: null,
  },
  expires: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString(),
};
// ─────────────────────────────────────────────────────────────────────────

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
});

const nextAuth = NextAuth({
  adapter: PrismaAdapter(db),
  session: { strategy: "jwt" },
  pages: {
    signIn: "/login",
  },
  providers: [
    Google({
      clientId: process.env.AUTH_GOOGLE_ID,
      clientSecret: process.env.AUTH_GOOGLE_SECRET,
    }),
    Credentials({
      name: "credentials",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        const parsed = loginSchema.safeParse(credentials);
        if (!parsed.success) return null;

        const user = await db.user.findUnique({
          where: { email: parsed.data.email },
        });

        if (!user?.passwordHash) return null;

        // In production, use bcrypt.compare here
        // For MVP, simple hash comparison placeholder
        const { createHash } = await import("crypto");
        const hash = createHash("sha256")
          .update(parsed.data.password)
          .digest("hex");

        if (hash !== user.passwordHash) return null;

        return {
          id: user.id,
          email: user.email,
          name: user.name,
          image: user.image,
        };
      },
    }),
  ],
  callbacks: {
    session({ session, token }) {
      if (token.sub) {
        session.user.id = token.sub;
      }
      return session;
    },
    jwt({ token, user }) {
      if (user) {
        token.sub = user.id;
      }
      return token;
    },
  },
});

export const { handlers, signIn, signOut } = nextAuth;

/**
 * Returns the current session.
 * When AUTH_BYPASS is enabled, always returns the static dev user session
 * so no login flow is required.
 */
export const auth: typeof nextAuth.auth = AUTH_BYPASS
  ? ((() => Promise.resolve(STATIC_SESSION)) as typeof nextAuth.auth)
  : nextAuth.auth;

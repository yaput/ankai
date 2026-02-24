/**
 * Seeds a static "dev" user for local development with auth bypass.
 *
 * Usage: npx tsx prisma/seed.ts
 */
import { PrismaClient } from "@prisma/client";

const STATIC_USER_ID = "dev-user-static-001";
const STATIC_USER_EMAIL = "dev@kaishi.local";
const STATIC_USER_NAME = "Dev User";

async function main() {
  const prisma = new PrismaClient();

  try {
    const user = await prisma.user.upsert({
      where: { id: STATIC_USER_ID },
      update: {
        email: STATIC_USER_EMAIL,
        name: STATIC_USER_NAME,
      },
      create: {
        id: STATIC_USER_ID,
        email: STATIC_USER_EMAIL,
        name: STATIC_USER_NAME,
      },
    });

    console.log(`✓ Static dev user seeded: ${user.id} (${user.email})`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});

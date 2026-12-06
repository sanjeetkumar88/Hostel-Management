import { hash } from "@node-rs/argon2";
import { eq } from "drizzle-orm";
import { getDb, getPool } from "../src/infrastructure/database/connection";
import { platformAdmins } from "../src/infrastructure/database/schema";

async function seedPlatformAdmin() {
  const email = (process.env.PLATFORM_ADMIN_EMAIL ?? "superadmin@hostelos.in").toLowerCase().trim();
  const password = process.env.PLATFORM_ADMIN_PASSWORD;
  if (!password || (process.env.NODE_ENV === "production" && password === "ChangeMeSuperAdmin123!")) {
    throw new Error("PLATFORM_ADMIN_PASSWORD must be explicitly set to a strong non-default password");
  }
  const fullName = process.env.PLATFORM_ADMIN_NAME ?? "Platform Super Admin";

  const db = getDb();
  const existing = await db
    .select({ id: platformAdmins.id })
    .from(platformAdmins)
    .where(eq(platformAdmins.email, email))
    .limit(1);

  if (existing[0]) {
    console.log(`Platform Super Admin already exists: ${email}`);
  } else {
    const passwordHash = await hash(password);
    await db.insert(platformAdmins).values({
      email,
      passwordHash,
      fullName,
      status: "active",
    });
    console.log(`Created Platform Super Admin: ${email}`);
  }

  await getPool().end();
}

seedPlatformAdmin().catch((err) => {
  console.error("Failed to seed Platform Super Admin:", err);
  process.exit(1);
});

import { eq } from "drizzle-orm";
import { getDb } from "@/infrastructure/database/connection";
import { organizations } from "@/infrastructure/database/schema";

export class OrganizationRepository {
  async findById(organizationId: string) {
    const db = getDb();
    const rows = await db
      .select()
      .from(organizations)
      .where(eq(organizations.id, organizationId))
      .limit(1);
    return rows[0] ?? null;
  }

  async update(
    organizationId: string,
    input: { name?: string; mode?: string; timezone?: string },
  ) {
    const db = getDb();
    const [updated] = await db
      .update(organizations)
      .set({
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.mode !== undefined ? { mode: input.mode } : {}),
        ...(input.timezone !== undefined ? { timezone: input.timezone } : {}),
        updatedAt: new Date(),
      })
      .where(eq(organizations.id, organizationId))
      .returning();
    return updated ?? null;
  }
}

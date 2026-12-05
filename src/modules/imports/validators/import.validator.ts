import { z } from "zod";

export const dryRunImportSchema = z
  .object({
    propertyId: z.string().uuid(),
    fileName: z.string().trim().min(1).max(255),
    csvContent: z.string().trim().min(1).max(2_000_000),
  })
  .strict();

export const importRowSchema = z
  .object({
    fullName: z.string().trim().min(2).max(160),
    phone: z.string().trim().min(10).max(20),
    email: z.string().trim().email().max(255).toLowerCase().optional().or(z.literal("")),
    bedCode: z.string().trim().min(1).max(48),
    startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "startDate must be YYYY-MM-DD"),
    endDate: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, "endDate must be YYYY-MM-DD")
      .optional()
      .or(z.literal("")),
    stayStatus: z.enum(["active", "checked_out"]).default("active"),
    monthlyRate: z.string().regex(/^\d+(\.\d{1,2})?$/, "Invalid monthlyRate"),
    openingBalance: z
      .string()
      .regex(/^\d+(\.\d{1,2})?$/, "Invalid openingBalance")
      .default("0.00"),
    emergencyContactName: z.string().trim().min(2).max(160),
    emergencyContactPhone: z.string().trim().min(10).max(20),
  })
  .refine((d) => !d.endDate || d.endDate >= d.startDate, {
    message: "endDate must be on or after startDate",
    path: ["endDate"],
  });

export type DryRunImportInput = z.infer<typeof dryRunImportSchema>;

export const inventoryImportSchema = z
  .object({
    propertyId: z.string().uuid(),
    csvContent: z.string().trim().min(1).max(2_000_000),
  })
  .strict();

export type InventoryImportInput = z.infer<typeof inventoryImportSchema>;

export function parseBedCodes(raw: string): string[] {
  return Array.from(
    new Set(
      raw
        .split(/[;|,]/)
        .map((s) => s.trim())
        .filter((s) => s.length > 0),
    ),
  );
}

export function inferFloorNumber(floorName: string, rawNumber?: string): number {
  if (rawNumber && /^-?\d+$/.test(rawNumber.trim())) {
    return Number(rawNumber.trim());
  }
  const lower = floorName.toLowerCase();
  if (lower.includes("ground") || lower === "g" || lower === "gf") return 0;
  const match = floorName.match(/-?\d+/);
  return match ? Number(match[0]) : 1;
}

export const inventoryImportRowSchema = z.object({
  buildingName: z.string().trim().min(1).max(120),
  blockName: z.string().trim().max(120).optional().or(z.literal("")),
  floorName: z.string().trim().min(1).max(120),
  floorNumber: z.number().int().min(-5).max(100),
  roomTypeName: z.string().trim().min(1).max(120),
  baseMonthlyRate: z.string().regex(/^\d+(\.\d{1,2})?$/, "Invalid baseMonthlyRate"),
  roomNumber: z.string().trim().min(1).max(48),
  capacity: z.number().int().min(1).max(20),
  bedCodes: z.array(z.string().trim().min(1).max(48)).min(1, "At least one bedCode is required"),
  monthlyRate: z.string().regex(/^\d+(\.\d{1,2})?$/, "Invalid monthlyRate").optional(),
});

export function parseCsvRows(csvText: string): Array<Record<string, string>> {
  const lines = csvText
    .replace(/\r\n/g, "\n")
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  if (lines.length < 2) return [];

  const splitLine = (line: string): string[] => {
    const cells: string[] = [];
    let current = "";
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i]!;
      if (ch === '"') {
        inQuotes = !inQuotes;
      } else if (ch === "," && !inQuotes) {
        cells.push(current.trim());
        current = "";
      } else {
        current += ch;
      }
    }
    cells.push(current.trim());
    return cells;
  };

  const headers = splitLine(lines[0]!);
  return lines.slice(1).map((line) => {
    const values = splitLine(line);
    const row: Record<string, string> = {};
    headers.forEach((h, idx) => {
      row[h] = values[idx] ?? "";
    });
    return row;
  });
}

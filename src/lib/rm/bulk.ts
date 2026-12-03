import { normalizeTzPhone, PAYMENT_METHODS } from "./format";

export type BulkCategory = { id: string; code: string; name: string };
export type BulkOfferingRow = { name: string; phone: string; date: string; method: string; amounts: Record<string, number> };

const normalized = (value: unknown) => String(value ?? "").trim().toLowerCase().replace(/[^a-z0-9]+/g, "");
function field(row: Record<string, unknown>, aliases: string[]): unknown {
  const wanted = new Set(aliases.map(normalized));
  const key = Object.keys(row).find((candidate) => wanted.has(normalized(candidate)));
  return key ? row[key] : "";
}

export function normalizeOfferingDate(value: unknown, fallback: string): string {
  const raw = String(value ?? "").trim();
  if (!raw) return fallback;
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) return raw;
  const slash = raw.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})/);
  if (slash) return `${slash[3]}-${slash[2]!.padStart(2, "0")}-${slash[1]!.padStart(2, "0")}`;
  const parsed = new Date(raw);
  return Number.isNaN(parsed.getTime()) ? raw : parsed.toISOString().slice(0, 10);
}

export function normalizePaymentMethod(value: unknown): string {
  const raw = String(value ?? "").trim();
  const key = normalized(raw);
  const aliases: Record<string, string> = {
    cash: "Cash", mpesa: "M-Pesa", vodacom: "M-Pesa", vodacommpesa: "M-Pesa",
    mixxbyyas: "Mixx by Yas", yas: "Mixx by Yas", tigopesa: "Mixx by Yas",
    airtelmoney: "Airtel Money", airtel: "Airtel Money", halopesa: "HaloPesa", halotel: "HaloPesa",
    bank: "Bank Transfer", banktransfer: "Bank Transfer", online: "Online Portal", onlineportal: "Online Portal",
  };
  return aliases[key] ?? (PAYMENT_METHODS.find((method) => normalized(method) === key) || raw || "Cash");
}

export function parseOfferingRows(rows: Record<string, unknown>[], categories: BulkCategory[], fallbackDate: string): BulkOfferingRow[] {
  return rows.map((row) => ({
    name: String(field(row, ["Full Name", "Member Name", "Name", "Jina", "Jina Kamili", "Mwanachama"]) ?? "").trim(),
    phone: String(field(row, ["Phone Number", "Phone", "Mobile", "Namba", "Namba ya Simu", "Simu"]) ?? "").trim(),
    date: normalizeOfferingDate(field(row, ["Date", "Offering Date", "Tarehe", "Date (YYYY-MM-DD)"]), fallbackDate),
    method: normalizePaymentMethod(field(row, ["Payment Method", "Method", "Njia", "Njia ya Malipo"])),
    amounts: Object.fromEntries(categories.map((category) => {
      const aliases = [category.code, category.name];
      if (normalized(category.code) === "zaka") aliases.push("Tithes", "Tithe", "Zaka");
      if (normalized(category.code) === "sadaka") aliases.push("Offering", "Offerings", "Sadaka");
      if (normalized(category.code) === "rm") aliases.push("RM", "Resource Mobilization");
      const amount = Number(String(field(row, aliases) ?? "0").replace(/[^\d.-]/g, ""));
      return [category.id, Number.isFinite(amount) ? Math.max(0, amount) : 0];
    })),
  }));
}

export function validateOfferingRow(row: BulkOfferingRow) {
  const phone = normalizeTzPhone(row.phone);
  const total = Object.values(row.amounts).reduce((sum, amount) => sum + amount, 0);
  const errors = [
    !phone && "Invalid phone", total <= 0 && "Zero amount", !row.name && "Name required",
    !PAYMENT_METHODS.includes(row.method as never) && "Invalid method",
    !/^\d{4}-\d{2}-\d{2}$/.test(row.date) && "Invalid date",
  ].filter(Boolean) as string[];
  return { phone, total, errors };
}

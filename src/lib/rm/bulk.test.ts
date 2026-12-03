import { describe, expect, it } from "vitest";
import { normalizeOfferingDate, normalizePaymentMethod, parseOfferingRows, validateOfferingRow } from "./bulk";

const categories = [{ id: "tithe-id", code: "ZAKA", name: "Tithes" }, { id: "rm-id", code: "RM", name: "RM" }];

describe("Excel offering import", () => {
  it("recognizes Swahili and English member headers and offering names", () => {
    const [row] = parseOfferingRows([{ "Jina Kamili": "Neema John", "Namba ya Simu": "0713000002", Tarehe: "03/12/2026", "Njia ya Malipo": "M-Pesa", Tithes: "20,000", "Resource Mobilization": "5,000" }], categories, "2026-12-03");
    expect(row).toEqual({ name: "Neema John", phone: "0713000002", date: "2026-12-03", method: "M-Pesa", amounts: { "tithe-id": 20000, "rm-id": 5000 } });
    expect(validateOfferingRow(row!).errors).toEqual([]);
  });

  it("normalizes common mobile network names", () => {
    expect(normalizePaymentMethod("Vodacom M-Pesa")).toBe("M-Pesa");
    expect(normalizePaymentMethod("Airtel")).toBe("Airtel Money");
  });

  it("keeps an invalid date visible for correction", () => {
    expect(normalizeOfferingDate("not-a-date", "2026-12-03")).toBe("not-a-date");
  });
});

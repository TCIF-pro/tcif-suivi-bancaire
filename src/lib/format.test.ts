import { describe, expect, it } from "vitest";
import { formatDateLong, formatDateShort, formatHeure, formatJourMois } from "./format";

describe("dates en français", () => {
  it("le premier du mois s'écrit « 1er »", () => {
    expect(formatDateLong("2026-12-01")).toBe("1er décembre 2026");
    expect(formatDateShort("2026-12-01")).toBe("1er déc.");
  });

  it("les autres jours ne changent pas", () => {
    expect(formatDateLong("2026-12-11")).toBe("11 décembre 2026");
    expect(formatDateLong("2026-12-21")).toBe("21 décembre 2026");
  });
});

describe("heure d'un achat, à Paris", () => {
  it("11h41 UTC en décembre, c'est 12:41 à Paris", () => {
    expect(formatHeure("2026-12-17T11:41:00Z")).toBe("12:41");
  });

  it("23h30 UTC le 31 octobre, c'est le 1er novembre à Paris", () => {
    expect(formatJourMois("2026-10-31T23:30:00Z")).toBe("1er novembre");
    expect(formatHeure("2026-10-31T23:30:00Z")).toBe("00:30");
  });
});

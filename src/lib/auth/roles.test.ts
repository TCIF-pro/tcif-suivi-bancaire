import { describe, expect, it } from "vitest";
import { voitApplePay } from "./roles";

const compte = (app_metadata: Record<string, unknown>) => ({ app_metadata });

describe("qui voit Apple Pay automatique (ouvert à tous le 27/12/2026)", () => {
  it("tout compte connecté, avec ou sans l'ancien marqueur apple_pay", () => {
    expect(voitApplePay(compte({}))).toBe(true);
    expect(voitApplePay(compte({ apple_pay: true }))).toBe(true);
    expect(voitApplePay(compte({ apple_pay: false }))).toBe(true);
    expect(voitApplePay(compte({ gratuit_a_vie: true }))).toBe(true);
    expect(voitApplePay(compte({ role: "admin" }))).toBe(true);
  });

  it("personne sans compte", () => {
    expect(voitApplePay(null)).toBe(false);
  });

  it("jamais le compte démo, même avec l'ancien marqueur", () => {
    expect(voitApplePay(compte({ role: "demo" }))).toBe(false);
    expect(voitApplePay(compte({ role: "demo", apple_pay: true }))).toBe(false);
  });
});

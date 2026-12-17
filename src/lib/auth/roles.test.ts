import { describe, expect, it } from "vitest";
import { voitApplePay } from "./roles";

const compte = (app_metadata: Record<string, unknown>) => ({ app_metadata });

describe("qui voit Apple Pay automatique", () => {
  it("le compte qui porte le marqueur apple_pay", () => {
    expect(voitApplePay(compte({ apple_pay: true }))).toBe(true);
  });

  it("personne d'autre", () => {
    expect(voitApplePay(null)).toBe(false);
    expect(voitApplePay(compte({}))).toBe(false);
    expect(voitApplePay(compte({ apple_pay: false }))).toBe(false);
    expect(voitApplePay(compte({ apple_pay: "true" }))).toBe(false);
    // La nouvelle interface ne suffit pas : c'est un autre marqueur.
    expect(voitApplePay(compte({ interface_v4: true }))).toBe(false);
  });

  it("jamais le compte démo, même avec le marqueur", () => {
    expect(voitApplePay(compte({ role: "demo", apple_pay: true }))).toBe(false);
  });
});

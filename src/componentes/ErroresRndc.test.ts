import { describe, expect, it } from "vitest";
import { conteoPorCodigo, pasoDespues, tiempoEntre } from "./ErroresRndc";

describe("tiempoEntre", () => {
  it("minutos, horas y dias", () => {
    expect(tiempoEntre("2026-12-03T22:52:00Z", "2026-12-03T22:57:46Z")).toBe("6 min");
    expect(tiempoEntre("2026-12-03T10:00:00Z", "2026-12-03T12:10:00Z")).toBe("2 h 10 min");
    expect(tiempoEntre("2026-12-03T10:00:00Z", "2026-12-03T13:00:00Z")).toBe("3 h");
    expect(tiempoEntre("2026-12-01T10:00:00Z", "2026-12-04T14:00:00Z")).toBe("3 d 4 h");
  });
});

describe("pasoDespues", () => {
  const en = "2026-12-03T22:52:00Z";
  it("con hora de resuelto dice cuanto tardo", () => {
    expect(pasoDespues({ en, resueltoEn: "2026-12-03T22:57:00Z", estadoViaje: "CONFIRMADO" })).toEqual({ texto: "Sí, a los 5 min", resuelto: true });
  });
  it("confirmado por otro camino (portal o manifiesto existente), anulado o pendiente", () => {
    expect(pasoDespues({ en, resueltoEn: null, estadoViaje: "CUMPLIDO" }).texto).toBe("Sí");
    expect(pasoDespues({ en, resueltoEn: null, estadoViaje: "ANULADO" }).texto).toBe("Anulado");
    expect(pasoDespues({ en, resueltoEn: null, estadoViaje: "MANIFIESTO_ERROR" })).toEqual({ texto: "Aún no", resuelto: false });
  });
});

describe("conteoPorCodigo", () => {
  it("cuenta por codigo, de mas a menos, y agrupa los sin codigo", () => {
    expect(conteoPorCodigo([{ codigo: "MAN246" }, { codigo: null }, { codigo: "MAN246" }, { codigo: "REM112" }])).toEqual([
      ["MAN246", 2],
      ["REM112", 1],
      ["Sin código", 1],
    ]);
  });
});

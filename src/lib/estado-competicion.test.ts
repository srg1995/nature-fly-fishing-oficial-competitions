import { describe, expect, it } from "vitest";
import { bloqueoTransicion, transicionesDesde } from "./estado-competicion";

const listo = { participantes: 6, lotes: 6, sinLote: 0, totalMangas: 4, mangasCerradas: 0 };

describe("transiciones", () => {
  it("cada estado ofrece sus pasos", () => {
    expect(transicionesDesde("borrador").map((t) => t.a)).toEqual(["publicada"]);
    expect(transicionesDesde("publicada").map((t) => t.a)).toEqual(["en_curso", "borrador"]);
    expect(transicionesDesde("en_curso").map((t) => t.a)).toEqual(["finalizada"]);
    expect(transicionesDesde("finalizada").map((t) => t.a)).toEqual(["en_curso", "archivada"]);
    expect(transicionesDesde("archivada")).toEqual([]);
  });
});

describe("bloqueoTransicion", () => {
  it("no deja saltarse pasos", () => {
    expect(bloqueoTransicion("borrador", "en_curso", listo)).toBe("Ese cambio de estado no está permitido");
  });

  it("para comenzar hacen falta participantes y un lote asignado a cada uno", () => {
    expect(bloqueoTransicion("publicada", "en_curso", listo)).toBeNull();
    expect(bloqueoTransicion("publicada", "en_curso", { ...listo, participantes: 0, lotes: 0 })).toBe(
      "Da de alta a los participantes antes de comenzar"
    );
    expect(bloqueoTransicion("publicada", "en_curso", { ...listo, lotes: 5 })).toBe(
      "Tiene que haber un lote por participante (hay 5 lotes y 6 participantes)"
    );
    expect(bloqueoTransicion("publicada", "en_curso", { ...listo, sinLote: 1 })).toBe("Hay 1 pescador sin lote asignado");
    expect(bloqueoTransicion("publicada", "en_curso", { ...listo, sinLote: 2 })).toBe("Hay 2 pescadores sin lote asignado");
  });

  it("para finalizar, todas las mangas cerradas; reabrir no pide nada", () => {
    expect(bloqueoTransicion("en_curso", "finalizada", { ...listo, mangasCerradas: 3 })).toBe(
      "Cierra todas las mangas antes de finalizar (cerradas 3 de 4)"
    );
    expect(bloqueoTransicion("en_curso", "finalizada", { ...listo, mangasCerradas: 4 })).toBeNull();
    expect(bloqueoTransicion("finalizada", "en_curso", { ...listo, participantes: 0 })).toBeNull();
  });
});

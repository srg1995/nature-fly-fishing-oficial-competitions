import { describe, expect, it } from "vitest";
import {
  avisosDeAsignacion,
  claveTramo,
  empiezaEnPorNumero,
  leerLote,
  mangasPorDefecto,
  problemasDeLotes,
  rolPorDefecto,
  siguienteNumeroLote,
} from "./lotes";

describe("rotación por defecto", () => {
  it("quien empieza en la 1 pesca en las impares y controla en las pares", () => {
    expect([1, 2, 3, 4].map((m) => rolPorDefecto(m, 1))).toEqual(["pesca", "control", "pesca", "control"]);
    expect([1, 2, 3, 4].map((m) => rolPorDefecto(m, 2))).toEqual(["control", "pesca", "control", "pesca"]);
  });

  it("crea las mangas del lote con tramos vacíos", () => {
    expect(mangasPorDefecto(2, 2)).toEqual([
      { manga: 1, tramo: "", rol: "control" },
      { manga: 2, tramo: "", rol: "pesca" },
    ]);
    expect(mangasPorDefecto(0, 1)).toHaveLength(1);
  });

  it("numera los lotes y alterna la manga de inicio", () => {
    expect(siguienteNumeroLote([])).toBe(1);
    expect(siguienteNumeroLote([{ numero: 1 }, { numero: 4 }])).toBe(5);
    expect(empiezaEnPorNumero(1)).toBe(1);
    expect(empiezaEnPorNumero(2)).toBe(2);
  });
});

describe("leerLote", () => {
  const mangas = [
    { manga: 2, tramo: " 3 ", rol: "control" },
    { manga: 1, tramo: "2", rol: "pesca" },
  ];

  it("acepta un lote con todas las mangas y las ordena", () => {
    expect(leerLote({ numero: 1, mangas }, 2)).toEqual({
      ok: true,
      lote: {
        numero: 1,
        mangas: [
          { manga: 1, tramo: "2", rol: "pesca" },
          { manga: 2, tramo: "3", rol: "control" },
        ],
      },
    });
  });

  it("rechaza tramos vacíos, mangas que faltan o sobran y números no válidos", () => {
    expect(leerLote({ numero: 1, mangas: [{ manga: 1, tramo: " ", rol: "pesca" }] }, 1)).toEqual({
      ok: false,
      error: "Cada manga necesita un tramo",
    });
    expect(leerLote({ numero: 1, mangas }, 4).ok).toBe(false);
    expect(leerLote({ numero: 1, mangas: [mangas[1], mangas[1]] }, 2).ok).toBe(false);
    expect(leerLote({ numero: 0, mangas }, 2).ok).toBe(false);
  });
});

describe("problemasDeLotes", () => {
  it("un sorteo cuadrado no tiene avisos", () => {
    expect(
      problemasDeLotes([
        { numero: 1, mangas: [{ manga: 1, tramo: "T2", rol: "pesca" }, { manga: 2, tramo: "3", rol: "control" }] },
        { numero: 2, mangas: [{ manga: 1, tramo: "t 2", rol: "control" }, { manga: 2, tramo: "3", rol: "pesca" }] },
      ])
    ).toEqual([]);
    expect(claveTramo("T 2")).toBe("t2");
  });

  it("avisa de tramos repetidos y de controles sin pescador o pescadores sin control", () => {
    expect(
      problemasDeLotes([
        { numero: 1, mangas: [{ manga: 1, tramo: "2", rol: "pesca" }] },
        { numero: 2, mangas: [{ manga: 1, tramo: "2", rol: "pesca" }] },
        { numero: 3, mangas: [{ manga: 1, tramo: "5", rol: "control" }] },
        { numero: 4, mangas: [{ manga: 1, tramo: "5", rol: "control" }] },
      ])
    ).toEqual([
      "Manga 1: en el tramo 2 pescan varios lotes (lotes 1 y 2)",
      "Manga 1: nadie controla el tramo 2",
      "Manga 1: el tramo 5 lo controlan varios lotes (lotes 3 y 4)",
      "Manga 1: los lotes 3 y 4 controlan el tramo 5, donde no pesca nadie",
    ]);
  });
});

it("con un solo lote controlando un tramo vacío lo dice en singular", () => {
  expect(problemasDeLotes([{ numero: 7, mangas: [{ manga: 2, tramo: "4", rol: "control" }] }])).toEqual([
    "Manga 2: el lote 7 controla el tramo 4, donde no pesca nadie",
  ]);
});

describe("avisosDeAsignacion", () => {
  it("sin avisos si hay un lote por pescador y todos asignados", () => {
    expect(avisosDeAsignacion(6, 6, 0)).toEqual([]);
  });

  it("avisa si faltan o sobran lotes y de los pescadores sin lote", () => {
    expect(avisosDeAsignacion(5, 6, 1)).toEqual([
      "Falta 1 lote: tiene que haber uno por participante (6)",
      "Hay 1 pescador sin lote asignado",
    ]);
    expect(avisosDeAsignacion(3, 6, 4)).toEqual([
      "Faltan 3 lotes: tiene que haber uno por participante (6)",
      "Hay 4 pescadores sin lote asignado",
    ]);
    expect(avisosDeAsignacion(8, 6, 0)).toEqual(["Sobran 2 lotes: tiene que haber uno por participante (6)"]);
    expect(avisosDeAsignacion(7, 6, 0)).toEqual(["Sobra 1 lote: tiene que haber uno por participante (6)"]);
  });
});

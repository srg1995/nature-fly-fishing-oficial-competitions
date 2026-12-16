import { describe, expect, it } from "vitest";
import { estadoManga, mangaQueSePuedeCerrar, misMangas, siguientePublicacion } from "./publicacion-mangas";

describe("estado de las mangas", () => {
  it("oculta, publicada o cerrada", () => {
    const e = { total: 4, visibles: 2, cerradas: 1 };
    expect([1, 2, 3, 4].map((m) => estadoManga(m, e))).toEqual(["cerrada", "publicada", "oculta", "oculta"]);
  });

  it("se cierran en orden y solo si están publicadas", () => {
    expect(mangaQueSePuedeCerrar({ total: 4, visibles: 2, cerradas: 0 })).toBe(1);
    expect(mangaQueSePuedeCerrar({ total: 4, visibles: 2, cerradas: 1 })).toBe(2);
    expect(mangaQueSePuedeCerrar({ total: 4, visibles: 2, cerradas: 2 })).toBeNull();
  });
});

describe("siguientePublicacion", () => {
  it("al principio se publican la 1 y la 2", () => {
    expect(siguientePublicacion({ total: 4, visibles: 0, cerradas: 0 })).toEqual({ desde: 1, hasta: 2 });
  });

  it("la 3 y la 4 solo cuando la 1 y la 2 están cerradas", () => {
    expect(siguientePublicacion({ total: 4, visibles: 2, cerradas: 0 })).toEqual({
      motivo: "Para publicar las siguientes, cierra antes las mangas 1 y 2",
    });
    expect(siguientePublicacion({ total: 4, visibles: 2, cerradas: 1 })).toEqual({
      motivo: "Para publicar las siguientes, cierra antes la manga 2",
    });
    expect(siguientePublicacion({ total: 4, visibles: 2, cerradas: 2 })).toEqual({ desde: 3, hasta: 4 });
  });

  it("no pasa del total y avisa cuando ya están todas", () => {
    expect(siguientePublicacion({ total: 5, visibles: 4, cerradas: 4 })).toEqual({ desde: 5, hasta: 5 });
    expect(siguientePublicacion({ total: 4, visibles: 4, cerradas: 2 })).toEqual({
      motivo: "Ya están publicadas todas las mangas",
    });
  });
});

describe("misMangas", () => {
  const lotes = [
    { id: "L1", mangas: [{ manga: 1, tramo: "2", rol: "pesca" as const }, { manga: 2, tramo: "3", rol: "control" as const }] },
    { id: "L2", mangas: [{ manga: 1, tramo: "2", rol: "control" as const }, { manga: 2, tramo: "3", rol: "pesca" as const }] },
  ];
  const pescadores = [
    { id: "a", nombre: "Ana", loteId: "L1" },
    { id: "b", nombre: "Luis", loteId: "L2" },
    { id: "c", nombre: "Eva", loteId: null },
  ];

  it("en las publicadas dice dónde pesca y a quién controla; las demás, ocultas", () => {
    expect(misMangas("a", pescadores, lotes, { total: 3, visibles: 2, cerradas: 0 })).toEqual([
      { manga: 1, visible: true, rol: "pesca", tramo: "2", leControla: "Luis" },
      { manga: 2, visible: true, rol: "control", tramo: "3", controlaA: "Luis", controlaAId: "b" },
      { manga: 3, visible: false },
    ]);
  });

  it("nada publicado, sin lote o sin esa manga en el lote: sin datos", () => {
    expect(misMangas("a", pescadores, lotes, { total: 2, visibles: 0, cerradas: 0 })).toEqual([
      { manga: 1, visible: false },
      { manga: 2, visible: false },
    ]);
    expect(misMangas("c", pescadores, lotes, { total: 1, visibles: 1, cerradas: 0 })).toEqual([{ manga: 1, visible: true }]);
    expect(misMangas("a", pescadores, lotes, { total: 3, visibles: 3, cerradas: 0 })[2]).toEqual({ manga: 3, visible: true });
    const solo = misMangas("b", [pescadores[1]], lotes, { total: 2, visibles: 2, cerradas: 0 });
    expect(solo[0].controlaA).toBeNull();
    expect(solo[0].controlaAId).toBeNull();
    expect(solo[1].leControla).toBeNull();
  });
});

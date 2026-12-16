import { describe, expect, it } from "vitest";
import {
  leerPlicaEditada,
  listaMangas,
  mangaElegida,
  pescadoresDeLaManga,
  planificarEdicionPlica,
  plicasDeManga,
  resumenManga,
  type PescadorDePlica,
} from "./plicas-manga";

const pescadores = [
  { id: "b", nombre: "Luis", apellidos: "García", plica: "10", tramo: "T1", rio: "Esla" },
  { id: "a", nombre: "Ana", apellidos: "Ruiz", plica: "2" },
  { id: "c", nombre: "Eva", plica: "1" },
];

const capturas = [
  { id: "1", pescadorId: "a", manga: 1, longitudCm: "25.5", puntos: 355, valida: true, hora: "10:30", tramo: "T3", rio: "Porma", createdAt: "2026-05-01T10:30:00Z" },
  { id: "2", pescadorId: "a", manga: 1, longitudCm: 31, puntos: 410, valida: true, hora: "09:15", createdAt: "2026-05-01T09:15:00Z" },
  { id: "3", pescadorId: "a", manga: 1, longitudCm: 40, puntos: 500, valida: false, hora: "11:00", createdAt: "2026-05-01T11:00:00Z" },
  { id: "4", pescadorId: "a", manga: 2, longitudCm: 22, puntos: 320, valida: true, hora: null, createdAt: "2026-05-02T09:00:00Z" },
  { id: "5", pescadorId: "b", manga: 2, longitudCm: 19, puntos: 290, valida: true, hora: null, createdAt: "2026-05-02T08:00:00Z" },
];

describe("mangas", () => {
  it("lista de 1 al total, al menos una", () => {
    expect(listaMangas(4)).toEqual([1, 2, 3, 4]);
    expect(listaMangas(0)).toEqual([1]);
    expect(listaMangas(Number.NaN)).toEqual([1]);
  });

  it("usa la manga de la URL solo si existe", () => {
    expect(mangaElegida("3", 4)).toBe(3);
    expect(mangaElegida("9", 4)).toBe(1);
    expect(mangaElegida(null, 4)).toBe(1);
    expect(mangaElegida("abc", 4)).toBe(1);
  });
});

describe("plicasDeManga", () => {
  it("saca a todos los pescadores ordenados por nº, tengan o no capturas", () => {
    const filas = plicasDeManga(pescadores, capturas, 1, 19);
    expect(filas.map((f) => f.pescador.plica)).toEqual(["1", "2", "10"]);
    expect(filas[0].capturas).toEqual([]);
    expect(filas[0].puntos).toBe(0);
    expect(filas[0].mayorCm).toBeNull();
  });

  it("ordena las capturas por hora y solo suma las válidas", () => {
    const ana = plicasDeManga(pescadores, capturas, 1, 19)[1];
    expect(ana.capturas.map((c) => c.id)).toEqual(["2", "1", "3"]);
    expect(ana.capturas[1].longitudCm).toBe(25.5);
    expect(ana.validas).toBe(2);
    expect(ana.puntos).toBe(765);
    expect(ana.mayorCm).toBe(31);
    expect(ana.tramo).toBe("T3");
    expect(ana.rio).toBe("Porma");
  });

  it("cuenta como válidas solo las que llegan a la talla mínima de la competición", () => {
    const ana = plicasDeManga(pescadores, capturas, 1, 30)[1];
    expect(ana.capturas.map((c) => c.bajoTalla)).toEqual([false, true, false]);
    expect(ana.validas).toBe(1);
    expect(ana.mayorCm).toBe(31);
    // Los puntos siguen sumando todo lo no anulado.
    expect(ana.puntos).toBe(765);
    const luis = plicasDeManga(pescadores, capturas, 2, 20)[2];
    expect(luis.validas).toBe(0);
    expect(luis.mayorCm).toBeNull();
    expect(luis.puntos).toBe(290);
  });

  it("sin hora, ordena por fecha de registro y usa el tramo del pescador", () => {
    const filas = plicasDeManga(pescadores, capturas, 2, 19);
    expect(filas[2].tramo).toBe("T1");
    expect(filas[2].rio).toBe("Esla");
    expect(filas[0].tramo).toBe("");
    expect(resumenManga(filas)).toEqual({ conCapturas: 2, total: 3 });
  });
});

const ID1 = "11111111-1111-4111-8111-111111111111";
const ID2 = "22222222-2222-4222-8222-222222222222";
const ID3 = "33333333-3333-4333-8333-333333333333";
const AJENO = "44444444-4444-4444-8444-444444444444";

describe("leerPlicaEditada", () => {
  it("acepta capturas nuevas y existentes en cm enteros", () => {
    const r = leerPlicaEditada(
      JSON.stringify([
        { id: ID1, longitudCm: 26, valida: true, hora: "09:15" },
        { longitudCm: 30, valida: false, hora: null },
      ])
    );
    expect(r).toEqual({
      ok: true,
      capturas: [
        { id: ID1, longitudCm: 26, valida: true, hora: "09:15" },
        { longitudCm: 30, valida: false, hora: null },
      ],
    });
  });

  it("rechaza JSON roto, medidas fuera de rango y horas mal escritas", () => {
    expect(leerPlicaEditada("{")).toEqual({ ok: false, error: "Datos de la plica no válidos" });
    expect(leerPlicaEditada(JSON.stringify([{ longitudCm: 0, valida: true, hora: null }])).ok).toBe(false);
    expect(leerPlicaEditada(JSON.stringify([{ longitudCm: 250, valida: true, hora: null }])).ok).toBe(false);
    expect(leerPlicaEditada(JSON.stringify([{ longitudCm: 25.5, valida: true, hora: null }])).ok).toBe(false);
    expect(leerPlicaEditada(JSON.stringify([{ longitudCm: 20, valida: true, hora: "25:00" }])).ok).toBe(false);
    expect(leerPlicaEditada(JSON.stringify({ no: "es lista" })).ok).toBe(false);
  });
});

describe("planificarEdicionPlica", () => {
  const guardadas = [
    { id: ID1, longitudCm: "25.5", valida: true, hora: "09:15:00" },
    { id: ID2, longitudCm: 31, valida: true, hora: null },
    { id: ID3, longitudCm: 40, valida: true, hora: null },
  ];

  it("cambia solo lo modificado, crea las nuevas y borra las quitadas", () => {
    const plan = planificarEdicionPlica(guardadas, [
      { id: ID1, longitudCm: 25.5, valida: true, hora: "09:15" },
      { id: ID2, longitudCm: 31, valida: false, hora: null },
      { longitudCm: 22, valida: true, hora: null },
    ]);
    expect(plan.actualizar).toEqual([{ id: ID2, longitudCm: 31, valida: false, hora: null }]);
    expect(plan.crear).toEqual([{ longitudCm: 22, valida: true, hora: null }]);
    expect(plan.borrar).toEqual([ID3]);
  });

  it("un id ajeno o repetido se trata como captura nueva", () => {
    const plan = planificarEdicionPlica(guardadas, [
      { id: AJENO, longitudCm: 20, valida: true, hora: null },
      { id: ID1, longitudCm: 26, valida: true, hora: "09:15" },
      { id: ID1, longitudCm: 27, valida: true, hora: null },
    ]);
    expect(plan.crear).toEqual([
      { longitudCm: 20, valida: true, hora: null },
      { longitudCm: 27, valida: true, hora: null },
    ]);
    expect(plan.actualizar.map((a) => a.id)).toEqual([ID1]);
    expect(plan.borrar).toEqual([ID2, ID3]);
  });
});

describe("pescadoresDeLaManga", () => {
  const lotes = [
    { id: "L1", mangas: [{ manga: 1, tramo: "2", rol: "pesca" as const }, { manga: 2, tramo: "3", rol: "control" as const }] },
    { id: "L2", mangas: [{ manga: 1, tramo: "2", rol: "control" as const }, { manga: 2, tramo: "3", rol: "pesca" as const }] },
  ];
  const gente: Array<PescadorDePlica & { loteId: string | null }> = [
    { id: "a", nombre: "Ana", plica: "1", loteId: "L1" },
    { id: "b", nombre: "Luis", plica: "2", loteId: "L2" },
    { id: "c", nombre: "Eva", plica: "3", loteId: null },
  ];

  it("en cada manga salen los que pescan, con su tramo y quién les controla, y los que no tienen lote", () => {
    const m1 = pescadoresDeLaManga(gente, lotes, [], 1);
    expect(m1.map((p) => [p.nombre, p.tramo ?? "", p.controlador, !!p.sinLote])).toEqual([
      ["Ana", "2", "Luis", false],
      ["Eva", "", null, true],
    ]);
    const m2 = pescadoresDeLaManga(gente, lotes, [], 2);
    expect(m2.map((p) => p.nombre)).toEqual(["Luis", "Eva"]);
    expect(m2[0].controlador).toBe("Ana");
  });

  it("también sale quien tiene capturas en una manga en la que controla, y sin controlador si nadie controla su tramo", () => {
    const m2 = pescadoresDeLaManga(gente, lotes, [{ pescadorId: "a", manga: 2 }], 2);
    expect(m2.map((p) => p.nombre)).toEqual(["Ana", "Luis", "Eva"]);
    const soloL1 = pescadoresDeLaManga([gente[0]], lotes, [], 1);
    expect(soloL1[0].controlador).toBeNull();
  });
});

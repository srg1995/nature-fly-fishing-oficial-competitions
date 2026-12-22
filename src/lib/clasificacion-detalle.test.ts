import { describe, expect, it } from "vitest";
import { clasificacionDetallada, clasificacionPorComunidad, textoTallas } from "./clasificacion-detalle";

const pescadores = [
  { id: "a", nombre: "Ana", apellidos: "Ruiz", plica: "1", club: "", comunidadAutonoma: "Asturias, Principado de", loteId: "l1" },
  { id: "b", nombre: "Luis", apellidos: "García", plica: "2", club: "Club Trucha", loteId: "l2", altaCompeticion: true },
  { id: "c", nombre: "Eva", plica: "3", provincia: "León", loteId: null },
];
const lotes = [
  { id: "l1", mangas: [{ manga: 1, tramo: "1", rol: "pesca" as const }, { manga: 2, tramo: "2", rol: "control" as const }] },
  { id: "l2", mangas: [{ manga: 1, tramo: "1", rol: "control" as const }, { manga: 2, tramo: "2", rol: "pesca" as const }] },
];
const c = (pescadorId: string, manga: number, tramo: string, cm: number, valida = true) => ({
  pescadorId,
  manga,
  tramo,
  longitudCm: String(cm),
  puntos: cm >= 19 ? 100 + cm * 20 : 15,
  valida,
});

describe("clasificacionDetallada", () => {
  const filas = clasificacionDetallada(
    pescadores,
    [c("a", 1, "1", 30), c("a", 1, "1", 22), c("a", 1, "1", 15), c("a", 1, "1", 40, false), c("b", 2, "2", 25), c("c", 2, "7", 25)],
    lotes,
    19
  );

  it("ordena por puntos y desempata con puestos iguales", () => {
    expect(filas.map((f) => [f.nombre, f.posicion])).toEqual([
      ["Ana Ruiz", 1],
      ["Luis García", 2],
      ["Eva", 2],
    ]);
  });

  it("una fila por manga pescada, con tramo, tallas, capturas, puesto y mayor", () => {
    const ana = filas[0];
    expect(ana.territorio).toBe("Asturias");
    expect(ana.bandera).toBe("/banderas/asturias.png");
    expect(ana.altaCompeticion).toBe(false);
    expect(ana.mangas).toEqual([
      { manga: 1, tramo: "1", tallas: [30, 22], menores: 1, capturas: 3, puntos: 700 + 540 + 15, mayor: 30, puesto: 1 },
    ]);
    expect(ana).toMatchObject({ capturas: 3, puntos: 1255, mayor: 30, sumaPuestos: 1, mejorPuesto: 1 });
  });

  it("incluye mangas sin lote si hay capturas y empata dentro de la manga", () => {
    expect(filas[1]).toMatchObject({ territorio: "Club Trucha", altaCompeticion: true, bandera: null });
    expect(filas[2]).toMatchObject({ territorio: "León", mangas: [{ manga: 2, tramo: "7", puesto: 1 }] });
    expect(filas[1].mangas[0].puesto).toBe(1);
  });

  it("pescador sin mangas", () => {
    const [f] = clasificacionDetallada([{ id: "z", nombre: "Zoe", plica: "9" }], [c("x", 1, "1", 20)], [], 19);
    expect(f).toMatchObject({ mangas: [], sumaPuestos: 0, mejorPuesto: null, puntos: 0, territorio: "" });
  });
});

describe("textoTallas", () => {
  it("tallas, menores y piezas", () => {
    expect(textoTallas({ tallas: [36, 33], menores: 2, capturas: 4 })).toBe("36 - 33 (+2) (4 pzs.)");
    expect(textoTallas({ tallas: [20], menores: 0, capturas: 1 })).toBe("20 (1 pz.)");
    expect(textoTallas({ tallas: [], menores: 0, capturas: 0 })).toBe("(0 pzs.)");
  });
});

describe("clasificacionPorComunidad", () => {
  const fila = (id: string, posicion: number, comunidad: string | null, titular: boolean) => ({
    posicion,
    pescadorId: id,
    nombre: id,
    plica: id,
    altaCompeticion: false,
    titular,
    comunidad,
    territorio: comunidad ?? "",
    bandera: null,
    sumaPuestos: 0,
    mejorPuesto: null,
    capturas: 0,
    puntos: 0,
    mayor: 0,
    mangas: [],
  });

  // Galicia: su mejor pescador (1º) no es titular y no cuenta.
  const filas = [
    fila("g1", 1, "Galicia", false),
    fila("a1", 2, "Asturias", true),
    fila("g2", 3, "Galicia", true),
    fila("a2", 4, "Asturias", true),
    fila("g3", 5, "Galicia", true),
    fila("x", 6, null, true),
  ];

  it("solo suman los titulares, con penalización por los que faltan", () => {
    const [asturias, galicia] = clasificacionPorComunidad(filas, 2);
    expect(asturias).toMatchObject({ posicion: 1, comunidad: "Asturias", suma: 6, titulares: 2 });
    expect(galicia).toMatchObject({ posicion: 2, comunidad: "Galicia", suma: 8, titulares: 2 });
    // Titulares primero y el resto después, aunque quedara mejor.
    expect(galicia.pescadores.map((p) => [p.pescadorId, p.titular])).toEqual([
      ["g2", true],
      ["g3", true],
      ["g1", false],
    ]);
  });

  it("no cuenta más titulares que el máximo y penaliza los huecos", () => {
    const [primera] = clasificacionPorComunidad(filas, 1);
    expect(primera).toMatchObject({ comunidad: "Asturias", suma: 2 });
    const res = clasificacionPorComunidad(filas, 4);
    // Asturias: 2 + 4 + 2 huecos × 7; Galicia: 3 + 5 + 2 huecos × 7.
    expect(res.map((c) => c.suma)).toEqual([20, 22]);
  });

  it("empata con el mismo puesto si suma y mejor puesto coinciden", () => {
    const res = clasificacionPorComunidad([fila("a", 1, "A", true), fila("b", 1, "B", true), fila("c", 3, "C", true)], 1);
    expect(res.map((c) => c.posicion)).toEqual([1, 1, 3]);
  });
});

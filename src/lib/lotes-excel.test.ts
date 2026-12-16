import * as XLSX from "xlsx";
import { describe, expect, it } from "vitest";
import { filasALotes, leerLotesDeExcel, parsearCeldaManga, parsearRol, plantillaLotes } from "./lotes-excel";

describe("parsearCeldaManga", () => {
  it("entiende «Pesca 2», «Controla 3» y las abreviaturas", () => {
    expect(parsearCeldaManga("Pesca 2")).toEqual({ rol: "pesca", tramo: "2" });
    expect(parsearCeldaManga("controla T-3")).toEqual({ rol: "control", tramo: "T-3" });
    expect(parsearCeldaManga("Control: 6")).toEqual({ rol: "control", tramo: "6" });
    expect(parsearCeldaManga("P2")).toEqual({ rol: "pesca", tramo: "2" });
    expect(parsearCeldaManga("c 10")).toEqual({ rol: "control", tramo: "10" });
  });

  it("rechaza celdas vacías o sin tramo", () => {
    expect(parsearCeldaManga("")).toBeNull();
    expect(parsearCeldaManga("Pesca ")).toBeNull();
    expect(parsearCeldaManga(7)).toBeNull();
    expect(parsearCeldaManga(undefined)).toBeNull();
  });
});

describe("parsearRol", () => {
  it("acepta «Pesca», «Controla» y sus abreviaturas", () => {
    expect(["Pesca", "p", "PESCAR"].map(parsearRol)).toEqual(["pesca", "pesca", "pesca"]);
    expect(["Controla", "c", "control"].map(parsearRol)).toEqual(["control", "control", "control"]);
    expect(parsearRol("")).toBeNull();
    expect(parsearRol(undefined)).toBeNull();
  });
});

describe("filasALotes", () => {
  it("crea un lote por fila y salta las vacías", () => {
    const r = filasALotes(
      [
        { Lote: 1, "Manga 1": "Pesca 2", "Manga 2": "Controla 3" },
        { Lote: "", "Manga 1": "", "Manga 2": "" },
        { "Nº lote": 2, M1: "C2", M2: "P3" },
      ],
      2
    );
    expect(r.errores).toEqual([]);
    expect(r.lotes).toEqual([
      { numero: 1, mangas: [{ manga: 1, rol: "pesca", tramo: "2" }, { manga: 2, rol: "control", tramo: "3" }] },
      { numero: 2, mangas: [{ manga: 1, rol: "control", tramo: "2" }, { manga: 2, rol: "pesca", tramo: "3" }] },
    ]);
  });

  it("avisa de celdas mal escritas, números no válidos y lotes repetidos", () => {
    const r = filasALotes(
      [
        { Lote: 1, "Manga 1": "Pesca 2" },
        { Lote: "x", "Manga 1": "Pesca 2" },
        { Lote: 2, "Manga 1": "nada" },
        { Lote: 3, "Manga 1": "Pesca 4" },
        { Lote: 3, "Manga 1": "Pesca 5" },
      ],
      1
    );
    expect(r.lotes.map((l) => l.numero)).toEqual([1, 3]);
    expect(r.errores).toEqual([
      "Fila 3: Número de lote no válido",
      "Fila 4: en la manga 1 indica el rol («Pesca» o «Controla») y el tramo",
      "Fila 6: el lote 3 está repetido",
    ]);
  });
});

describe("formato en dos columnas por manga (rol y tramo)", () => {
  it("lee el rol y el tramo que pesca o controla", () => {
    const r = filasALotes(
      [
        { Lote: 1, "Manga 1 rol": "Pesca", "Manga 1 tramo": 2, "Manga 2 rol": "Controla", "Manga 2 tramo": "3" },
        { Lote: 2, "Manga 1 rol": "c", "Manga 1 tramo": "2", "Manga 2 rol": "P", "Manga 2 tramo": 3 },
      ],
      2
    );
    expect(r.errores).toEqual([]);
    expect(r.lotes[0].mangas).toEqual([
      { manga: 1, rol: "pesca", tramo: "2" },
      { manga: 2, rol: "control", tramo: "3" },
    ]);
    expect(r.lotes[1].mangas[0]).toEqual({ manga: 1, rol: "control", tramo: "2" });
  });

  it("dice qué falta: el rol, el tramo donde pesca o el tramo que controla", () => {
    const r = filasALotes(
      [
        { Lote: 1, "Manga 1 rol": "", "Manga 1 tramo": "2" },
        { Lote: 2, "Manga 1 rol": "Pesca", "Manga 1 tramo": "" },
        { Lote: 3, "Manga 1 rol": "Controla", "Manga 1 tramo": " " },
      ],
      1
    );
    expect(r.errores).toEqual([
      "Fila 2: en «Manga 1 rol» pon «Pesca» o «Controla»",
      "Fila 3: en «Manga 1 tramo» falta el tramo donde pesca",
      "Fila 4: en «Manga 1 tramo» falta el tramo que controla",
    ]);
  });
});

describe("plantilla", () => {
  it("una fila por lote con el rol puesto y el tramo vacío, más un ejemplo que se importa bien", () => {
    const buffer = plantillaLotes(2, 4);
    const wb = XLSX.read(buffer, { type: "buffer" });
    expect(wb.SheetNames).toEqual(["Lotes", "Ejemplo", "Instrucciones"]);
    const cabecera = XLSX.utils.sheet_to_json<string[]>(wb.Sheets.Lotes, { header: 1 })[0];
    expect(cabecera.slice(0, 5)).toEqual(["Lote", "Manga 1 rol", "Manga 1 tramo", "Manga 2 rol", "Manga 2 tramo"]);
    const filas = XLSX.utils.sheet_to_json<Record<string, unknown>>(wb.Sheets.Lotes, { defval: "" });
    expect(filas[0]["Manga 1 rol"]).toBe("Pesca");
    expect(filas[0]["Manga 1 tramo"]).toBe("");
    expect(filas[1]["Manga 1 rol"]).toBe("Controla");

    // Sin tramos todavía: cada fila da error hasta que se rellene.
    const vacia = leerLotesDeExcel(new Uint8Array(buffer).buffer, 4);
    expect(vacia.lotes).toEqual([]);
    expect(vacia.errores[0]).toBe("Fila 2: en «Manga 1 tramo» falta el tramo donde pesca");

    const ejemplo = filasALotes(XLSX.utils.sheet_to_json<Record<string, unknown>>(wb.Sheets.Ejemplo), 4);
    expect(ejemplo.errores).toEqual([]);
    expect(ejemplo.lotes[0].mangas.map((m) => `${m.rol} ${m.tramo}`)).toEqual([
      "pesca 2",
      "control 3",
      "pesca 6",
      "control 6",
    ]);
  });
});

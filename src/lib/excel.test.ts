import * as XLSX from "xlsx";
import { describe, expect, it } from "vitest";
import type { CatchRecord, MangaStats, PescadorStats } from "@/types";
import {
  generarExcelResultados,
  getExcelFilename,
  leerSiNo,
  plantillaParticipantes,
  parseParticipantesFromExcel,
} from "./excel";

function buffer(rows: Record<string, string>[]): ArrayBuffer {
  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Participantes");
  return XLSX.write(wb, { type: "array", bookType: "xlsx" });
}

describe("parseParticipantesFromExcel", () => {
  it("lee las columnas sin importar mayúsculas, tildes ni espacios", () => {
    const [fila] = parseParticipantesFromExcel(
      buffer([
        {
          Nombre: " Juan ",
          Apellidos: "Pérez Gil",
          DNI: "12345678z",
          "Nº de licencia": "LIC-1",
          "Nº de federativa": "FED-9",
          "Fecha de nacimiento": "07/03/1985",
          Provincia: "León",
          "Alta competición (AC)": "Sí",
        },
      ]),
    );
    expect(fila).toEqual({
      nombre: "Juan",
      apellidos: "Pérez Gil",
      dni: "12345678z",
      numeroLicencia: "LIC-1",
      numeroFederativa: "FED-9",
      fechaNacimiento: "07/03/1985",
      provincia: "León",
      comunidad: "",
      altaCompeticion: true,
      titular: false,
    });
  });

  it("lee la columna Comunidad (o CCAA)", () => {
    const [a, b] = parseParticipantesFromExcel(
      buffer([{ Nombre: "Ana", Comunidad: "Galicia" }, { Nombre: "Luis", CCAA: "Madrid" }]),
    );
    expect(a.comunidad).toBe("Galicia");
    expect(b.comunidad).toBe("Madrid");
  });

  it("deja vacías las columnas que faltan", () => {
    const [fila] = parseParticipantesFromExcel(
      buffer([{ nombre: "Ana", licencia: "L2" }]),
    );
    expect(fila).toMatchObject({
      nombre: "Ana",
      apellidos: "",
      dni: "",
      numeroLicencia: "L2",
      fechaNacimiento: "",
      altaCompeticion: false,
    });
  });
});

describe("leerSiNo", () => {
  it("marca la casilla con Sí, X, AC, 1 o true", () => {
    for (const v of ["Sí", "si", "X", "ac", "1", true, "TRUE"])
      expect(leerSiNo(v)).toBe(true);
    for (const v of ["", "No", "n", 0, null, false])
      expect(leerSiNo(v)).toBe(false);
  });
});

describe("getExcelFilename", () => {
  it("incluye la fecha en formato ISO", () => {
    expect(getExcelFilename()).toMatch(
      /^clasificacion-campeonato-salmonidos-\d{4}-\d{2}-\d{2}\.xlsx$/,
    );
  });
});

describe("generarExcelResultados", () => {
  const pescador: PescadorStats = {
    pescadorId: "p1",
    nombre: "Juan",
    plica: "7",
    club: "Club A",
    turno: "A",
    tramo: "T1",
    rio: "Esla",
    totalCapturas: 2,
    capturasValidas: 1,
    capturasMenores19: 1,
    totalCm: 40,
    totalPuntos: 515,
    mejorPieza: 25,
    posicion: 1,
  };
  const manga: MangaStats = {
    manga: 1,
    dia: 1,
    sesion: "mañana",
    turno: "A",
    totalCapturas: 2,
    capturasValidas: 1,
    totalPuntos: 515,
    pescadoresParticipantes: 1,
  };
  const captura: CatchRecord & { nombre: string } = {
    id: "12345678-aaaa",
    nombre: "Juan",
    pescadorId: "p1",
    sessionId: null,
    manga: 1,
    tramo: "T1",
    rio: "Esla",
    longitudCm: 25,
    puntos: 600,
    valida: true,
    hora: null,
    observaciones: "",
    juezId: null,
    createdAt: new Date("2026-05-01T10:00:00"),
    updatedAt: new Date("2026-05-01T10:00:00"),
  };

  it("con el detalle, la primera hoja es la clasificación por manga y tramo", async () => {
    const detalle = [
      {
        posicion: 1,
        pescadorId: "p1",
        nombre: "Juan Gil",
        plica: "7",
        altaCompeticion: true,
        titular: false,
        comunidad: null,
        territorio: "León",
        bandera: null,
        sumaPuestos: 1,
        mejorPuesto: 1,
        capturas: 2,
        puntos: 615,
        mayor: 25,
        mangas: [
          {
            manga: 1,
            tramo: "T1",
            tallas: [25],
            menores: 1,
            capturas: 2,
            puntos: 615,
            mayor: 25,
            puesto: 1,
          },
        ],
      },
    ];
    const blob = generarExcelResultados(
      [pescador],
      [manga],
      [captura],
      detalle,
    );
    const wb = XLSX.read(await blob.arrayBuffer(), { type: "array" });
    expect(wb.SheetNames[0]).toBe("Clasificación");
    const filas = XLSX.utils.sheet_to_json<(string | number)[]>(
      wb.Sheets["Clasificación"],
      { header: 1 },
    );
    expect(filas[1]).toEqual([
      1,
      "Juan Gil (7)",
      "AC",
      "León",
      "",
      "",
      1,
      1,
      2,
      615,
      25,
    ]);
    expect(filas[2]).toEqual([
      "",
      "",
      "",
      "",
      "Manga 1 · Tramo T1",
      "25 (+1) (2 pzs.)",
      1,
      "",
      2,
      615,
      25,
    ]);
  });

  it("genera un libro con las cuatro hojas y los datos", async () => {
    const blob = generarExcelResultados([pescador], [manga], [captura]);
    const wb = XLSX.read(await blob.arrayBuffer(), { type: "array" });
    expect(wb.SheetNames).toEqual([
      "Clasificación General",
      "Resultados por Manga",
      "Capturas Detalladas",
      "Estadísticas",
    ]);
    const clasificacion = XLSX.utils.sheet_to_json<string[]>(
      wb.Sheets["Clasificación General"],
      {
        header: 1,
      },
    );
    expect(clasificacion[3]?.[1]).toBe("Juan");
  });

  it("no falla sin participantes", () => {
    expect(() => generarExcelResultados([], [], [])).not.toThrow();
  });
});

describe("plantillaParticipantes", () => {
  it("trae las columnas que lee la importación y ninguna fila que importar", () => {
    const buffer = plantillaParticipantes("provincial");
    const wb = XLSX.read(buffer, { type: "buffer" });
    expect(wb.SheetNames).toEqual(["Participantes", "Instrucciones"]);
    const cabecera = XLSX.utils.sheet_to_json<string[]>(
      wb.Sheets.Participantes,
      { header: 1 },
    )[0];
    expect(cabecera).toEqual([
      "Nombre",
      "Apellidos",
      "DNI",
      "Nº de licencia",
      "Nº de federativa",
      "Fecha de nacimiento",
      "Provincia",
      "Alta competición (AC)",
    ]);
    expect(parseParticipantesFromExcel(new Uint8Array(buffer).buffer)).toEqual(
      [],
    );
  });
});

describe("plantillaParticipantes por nivel", () => {
  const leer = (buffer: Buffer) => {
    const wb = XLSX.read(buffer, { type: "buffer" });
    const cabecera = XLSX.utils.sheet_to_json<string[]>(wb.Sheets.Participantes, { header: 1 })[0];
    const instrucciones = XLSX.utils
      .sheet_to_json<string[]>(wb.Sheets.Instrucciones, { header: 1 })
      .map((f) => f.join(" "))
      .join("\n");
    return { cabecera, instrucciones };
  };

  it("en nacional pide la comunidad, obligatoria", () => {
    const { cabecera, instrucciones } = leer(plantillaParticipantes("nacional"));
    expect(cabecera).toContain("Comunidad");
    expect(cabecera).not.toContain("Provincia");
    expect(instrucciones).toContain("Fecha de nacimiento (dd/mm/aaaa) y Comunidad");
    expect(cabecera).toContain("Titular (SA)");
    expect(instrucciones).toContain("Titular (SA)");
  });

  it("lee la columna Titular (SA)", () => {
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet([{ Nombre: "Ana", "Titular (SA)": "X" }, { Nombre: "Luis" }]), "P");
    const buf = XLSX.write(wb, { type: "array", bookType: "xlsx" }) as ArrayBuffer;
    const [a, b] = parseParticipantesFromExcel(buf);
    expect(a.titular).toBe(true);
    expect(b.titular).toBe(false);
  });

  it("en open pide la comunidad, opcional", () => {
    const { cabecera, instrucciones } = leer(plantillaParticipantes("open"));
    expect(cabecera).toContain("Comunidad");
    expect(instrucciones).toContain("Opcionales: Nº de licencia, Nº de federativa y Comunidad");
  });

  it("en social pide la provincia", () => {
    const { cabecera } = leer(plantillaParticipantes("social"));
    expect(cabecera).toContain("Provincia");
    expect(cabecera).not.toContain("Titular (SA)");
    expect(cabecera).not.toContain("Comunidad");
  });
});

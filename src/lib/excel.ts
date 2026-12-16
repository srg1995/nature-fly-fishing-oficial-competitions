import * as XLSX from "xlsx";
import { format } from "date-fns";
import { es } from "date-fns/locale";
import type { PescadorStats, CatchRecord, MangaStats } from "@/types";

interface CatchWithPescador extends CatchRecord {
  nombre: string;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function autoFitColumns(ws: XLSX.WorkSheet, data: string[][]): void {
  const colWidths = data[0]?.map((_, colIndex) => {
    return Math.max(
      ...data.map((row) => (row[colIndex] ?? "").toString().length),
      10
    );
  });
  ws["!cols"] = colWidths?.map((w) => ({ wch: Math.min(w + 2, 50) }));
}

function applyHeaderStyle(ws: XLSX.WorkSheet, headerRow: number, colCount: number): void {
  for (let col = 0; col < colCount; col++) {
    const cellRef = XLSX.utils.encode_cell({ r: headerRow, c: col });
    if (!ws[cellRef]) continue;
    ws[cellRef].s = {
      font: { bold: true, color: { rgb: "FFFFFF" } },
      fill: { fgColor: { rgb: "0369A1" } },
      alignment: { horizontal: "center" },
    };
  }
}

// ─── Export ───────────────────────────────────────────────────────────────────

export function generarExcelResultados(
  clasificacion: PescadorStats[],
  mangaStats: MangaStats[],
  capturas: CatchWithPescador[]
): Blob {
  const wb = XLSX.utils.book_new();

  // Propiedades del libro con información de FEPYC
  wb.Props = {
    Title: "VI Campeonato Nacional Salmónidos Lance Mosca Dúos",
    Author: "FEPYC",
    Subject: "Resultados del Campeonato de Pesca con Mosca",
  };

  // ── Hoja 1: Clasificación General ─────────────────────────────────────────
  const clasificacionHeaders = [
    "Posición", "Pescador", "Club", "Plica",
    "Tramo", "Río", "Capturas Válidas", "< 19 cm", "Total cm", "Mejor Pieza", "Puntos Totales",
  ];
  const clasificacionData = clasificacion.map((p) => [
    String(p.posicion ?? ""),
    p.nombre,
    p.club,
    p.plica,
    p.tramo,
    p.rio,
    String(p.capturasValidas),
    String(p.capturasMenores19),
    p.totalCm.toFixed(1),
    `${p.mejorPieza} cm`,
    String(p.totalPuntos),
  ]);

  const ws1Data = [
    ["VI CAMPEONATO NACIONAL SALMÓNIDOS LANCE MOSCA DÚOS - FEPYC"],
    [],
    clasificacionHeaders,
    ...clasificacionData
  ];
  const ws1 = XLSX.utils.aoa_to_sheet(ws1Data);
  autoFitColumns(ws1, ws1Data);
  ws1["!autofilter"] = { ref: `A3:K${ws1Data.length}` };

  // Estilo del título
  ws1["A1"].s = {
    font: { bold: true, size: 14, color: { rgb: "FFFFFF" } },
    fill: { fgColor: { rgb: "0369A1" } },
    alignment: { horizontal: "center", vertical: "center" },
  };
  ws1["!merges"] = [{ s: { r: 0, c: 0 }, e: { r: 0, c: 10 } }];
  ws1["!rows"] = [{ hpx: 25 }];

  applyHeaderStyle(ws1, 2, clasificacionHeaders.length);
  XLSX.utils.book_append_sheet(wb, ws1, "Clasificación General");

  // ── Hoja 2: Resultados por Manga ───────────────────────────────────────────
  const mangaHeaders = [
    "Manga", "Pescadores Participantes", "Total Capturas", "Capturas Válidas", "Total Puntos",
  ];
  const mangaData = mangaStats.map((m) => [
    `Manga ${m.manga}`,
    String(m.pescadoresParticipantes),
    String(m.totalCapturas),
    String(m.capturasValidas),
    String(m.totalPuntos),
  ]);

  const ws2Data = [mangaHeaders, ...mangaData];
  const ws2 = XLSX.utils.aoa_to_sheet(ws2Data);
  autoFitColumns(ws2, ws2Data);
  applyHeaderStyle(ws2, 0, mangaHeaders.length);
  XLSX.utils.book_append_sheet(wb, ws2, "Resultados por Manga");

  // ── Hoja 3: Capturas Detalladas ────────────────────────────────────────────
  const capturaHeaders = [
    "ID", "Pescador", "Manga", "Tramo", "Río",
    "Longitud (cm)", "Puntos", "Válida", "Hora", "Observaciones", "Fecha Registro",
  ];
  const capturaData = capturas.map((c) => [
    c.id.substring(0, 8),
    c.nombre,
    String(c.manga),
    c.tramo,
    c.rio,
    String(c.longitudCm),
    String(c.puntos),
    c.valida ? "Sí" : "No",
    c.hora ?? "",
    c.observaciones,
    c.createdAt ? format(new Date(c.createdAt), "dd/MM/yyyy HH:mm", { locale: es }) : "",
  ]);

  const ws3Data = [capturaHeaders, ...capturaData];
  const ws3 = XLSX.utils.aoa_to_sheet(ws3Data);
  autoFitColumns(ws3, ws3Data);
  ws3["!autofilter"] = { ref: `A1:K${ws3Data.length}` };
  applyHeaderStyle(ws3, 0, capturaHeaders.length);
  XLSX.utils.book_append_sheet(wb, ws3, "Capturas Detalladas");

  // ── Hoja 4: Estadísticas ───────────────────────────────────────────────────
  const totalPuntos = clasificacion.reduce((s, p) => s + p.totalPuntos, 0);
  const totalCapturas = clasificacion.reduce((s, p) => s + p.totalCapturas, 0);
  const mejorPieza = Math.max(...clasificacion.map((p) => p.mejorPieza), 0);
  const lider = clasificacion[0];

  const statsData = [
    ["VI CAMPEONATO NACIONAL SALMÓNIDOS LANCE MOSCA DÚOS"],
    ["Federación de Pesca y Actividades Subacuáticas de Castilla y León (FEPYC)"],
    [""],
    ["Estadísticas del Campeonato", ""],
    ["Fecha de exportación", format(new Date(), "dd/MM/yyyy HH:mm", { locale: es })],
    ["", ""],
    ["Total de pescadores participantes", String(clasificacion.length)],
    ["Total de capturas válidas", String(totalCapturas)],
    ["Total de puntos acumulados", String(totalPuntos)],
    ["Mejor pieza (cm)", String(mejorPieza)],
    ["", ""],
    ["Líder", lider?.nombre ?? "N/A"],
    ["Club del líder", lider?.club ?? "N/A"],
    ["Puntos del líder", String(lider?.totalPuntos ?? 0)],
    ["Capturas válidas del líder", String(lider?.capturasValidas ?? 0)],
  ];

  const ws4 = XLSX.utils.aoa_to_sheet(statsData);
  ws4["!cols"] = [{ wch: 38 }, { wch: 25 }];

  // Estilos para títulos
  ws4["A1"].s = {
    font: { bold: true, size: 12, color: { rgb: "FFFFFF" } },
    fill: { fgColor: { rgb: "0369A1" } },
    alignment: { horizontal: "left", vertical: "center" },
  };
  ws4["A2"].s = {
    font: { italic: true, size: 10, color: { rgb: "666666" } },
    alignment: { horizontal: "left", vertical: "center" },
  };

  XLSX.utils.book_append_sheet(wb, ws4, "Estadísticas");

  // ── Generar buffer ─────────────────────────────────────────────────────────
  const buffer = XLSX.write(wb, { bookType: "xlsx", type: "array" });
  return new Blob([buffer], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
}

// ─── Filename ─────────────────────────────────────────────────────────────────

export function getExcelFilename(): string {
  const fecha = format(new Date(), "yyyy-MM-dd");
  return `clasificacion-campeonato-salmonidos-${fecha}.xlsx`;
}

// ─── Import from Excel ────────────────────────────────────────────────────────

export interface ImportedParticipanteRow {
  nombre: string;
  apellidos: string;
  dni: string;
  numeroLicencia: string;
  numeroFederativa: string;
  /** Tal cual viene de Excel (texto, número de serie o Date): se valida al dar de alta. */
  fechaNacimiento: unknown;
  /** Nombre de la provincia (opcional); se busca al dar de alta. */
  provincia: string;
}

/** Cabecera sin tildes, mayúsculas, espacios ni símbolos: "Nº de licencia" → "ndelicencia". */
function claveCabecera(cabecera: string): string {
  return cabecera
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]/g, "");
}

const CABECERAS: Record<keyof ImportedParticipanteRow, string[]> = {
  nombre: ["nombre"],
  apellidos: ["apellidos", "apellido"],
  dni: ["dni", "nie", "dninie", "documento"],
  numeroLicencia: ["licencia", "nlicencia", "ndelicencia", "numerolicencia", "numerodelicencia"],
  numeroFederativa: ["federativa", "nfederativa", "ndefederativa", "numerofederativa", "numerodefederativa"],
  fechaNacimiento: ["nacimiento", "fechanacimiento", "fechadenacimiento"],
  provincia: ["provincia"],
};

/**
 * Lee la primera hoja del Excel de participantes. Columnas: Nombre,
 * Apellidos, DNI, Nº de licencia, Nº de federativa, Fecha de nacimiento y
 * Provincia (opcional), sin importar mayúsculas, tildes ni espacios.
 */
export function parseParticipantesFromExcel(buffer: ArrayBuffer): ImportedParticipanteRow[] {
  const wb = XLSX.read(buffer, { type: "array", cellDates: true });
  const ws = wb.Sheets[wb.SheetNames[0]];
  if (!ws) throw new Error("El archivo Excel no contiene hojas");

  const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(ws, { defval: "" });

  return rows.map((row) => {
    const porClave = new Map(Object.entries(row).map(([k, v]) => [claveCabecera(k), v]));
    const leer = (campo: keyof ImportedParticipanteRow): unknown =>
      CABECERAS[campo].map((c) => porClave.get(c)).find((v) => v !== undefined && v !== "") ?? "";
    const texto = (campo: keyof ImportedParticipanteRow) => String(leer(campo)).trim();
    return {
      nombre: texto("nombre"),
      apellidos: texto("apellidos"),
      dni: texto("dni"),
      numeroLicencia: texto("numeroLicencia"),
      numeroFederativa: texto("numeroFederativa"),
      fechaNacimiento: leer("fechaNacimiento"),
      provincia: texto("provincia"),
    };
  });
}

/**
 * Plantilla para importar participantes: la hoja «Participantes» con las
 * columnas que lee `parseParticipantesFromExcel`, vacía para rellenar, y una
 * hoja de instrucciones con un ejemplo (el ejemplo no se importa).
 */
export function plantillaParticipantes(): Buffer {
  const cabecera = ["Nombre", "Apellidos", "DNI", "Nº de licencia", "Nº de federativa", "Fecha de nacimiento", "Provincia"];
  const ws = XLSX.utils.aoa_to_sheet([cabecera]);
  ws["!cols"] = cabecera.map((c) => ({ wch: Math.max(14, c.length + 2) }));
  const instrucciones = XLSX.utils.aoa_to_sheet([
    ["Cómo rellenar la plantilla de participantes"],
    ["Una fila por pescador en la hoja «Participantes»."],
    ["Obligatorios: Nombre, Apellidos, DNI (o NIE) y Fecha de nacimiento (dd/mm/aaaa)."],
    ["Opcionales: Nº de licencia, Nº de federativa y Provincia (la comunidad autónoma se pone sola)."],
    ["Al importar, a cada pescador se le asignan su usuario y su contraseña."],
    [],
    ["Ejemplo:"],
    cabecera,
    ["Ana", "Pescadora Ruiz", "12345678Z", "LIC-001", "FED-001", "07/03/1985", "León"],
  ]);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Participantes");
  XLSX.utils.book_append_sheet(wb, instrucciones, "Instrucciones");
  return XLSX.write(wb, { type: "buffer", bookType: "xlsx" }) as Buffer;
}

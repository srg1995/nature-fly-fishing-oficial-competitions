/**
 * Importar lotes desde Excel y plantilla para descargar.
 *
 * Formato: una fila por lote. Columna «Lote» con el número y, por cada manga,
 * dos columnas: «Manga N rol» («Pesca» o «Controla») y «Manga N tramo» (el
 * tramo donde pesca o el tramo que controla). También se acepta una sola
 * columna «Manga N» con todo junto: «Pesca 2», «Controla 3», «P2», «C3».
 */
import * as XLSX from "xlsx";
import { leerLote, rolPorDefecto, type LoteConMangas, type RolEnManga } from "./lotes";

/** «Pesca», «P», «Controla», «C»… → rol. */
export function parsearRol(valor: unknown): RolEnManga | null {
  const texto = String(valor ?? "").trim().toLowerCase();
  if (/^(pesca|pescar|p)$/.test(texto)) return "pesca";
  if (/^(controla|control|controlar|c)$/.test(texto)) return "control";
  return null;
}

/** «Pesca 2», «P2», «controla T-3»… → rol y tramo. */
export function parsearCeldaManga(valor: unknown): { rol: RolEnManga; tramo: string } | null {
  const texto = String(valor ?? "").trim();
  const m = /^(pesca|pescar|p|controla|control|controlar|c)\b\s*[:\-.]?\s*(.+)$/i.exec(texto) ??
    /^(p|c)(\d.*)$/i.exec(texto);
  if (!m) return null;
  const tramo = m[2].trim();
  if (!tramo) return null;
  return { rol: m[1].toLowerCase().startsWith("p") ? "pesca" : "control", tramo };
}

function clave(cabecera: string): string {
  return cabecera.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]/g, "");
}

/** Rol y tramo de una manga: en dos columnas (rol y tramo) o en una sola. */
function leerManga(
  porClave: Map<string, unknown>,
  manga: number
): { rol: RolEnManga; tramo: string } | string {
  const rolCelda = porClave.get(`manga${manga}rol`);
  const tramoCelda = porClave.get(`manga${manga}tramo`);
  if (rolCelda !== undefined || tramoCelda !== undefined) {
    const rol = parsearRol(rolCelda);
    if (!rol) return `en «Manga ${manga} rol» pon «Pesca» o «Controla»`;
    const tramo = String(tramoCelda ?? "").trim();
    if (!tramo) {
      return rol === "pesca"
        ? `en «Manga ${manga} tramo» falta el tramo donde pesca`
        : `en «Manga ${manga} tramo» falta el tramo que controla`;
    }
    return { rol, tramo };
  }
  const junta = parsearCeldaManga(porClave.get(`manga${manga}`) ?? porClave.get(`m${manga}`));
  return junta ?? `en la manga ${manga} indica el rol («Pesca» o «Controla») y el tramo`;
}

/** Convierte las filas leídas del Excel en lotes; las filas con errores se avisan. */
export function filasALotes(
  filas: Array<Record<string, unknown>>,
  totalMangas: number
): { lotes: LoteConMangas[]; errores: string[] } {
  const lotes: LoteConMangas[] = [];
  const errores: string[] = [];
  const vistos = new Set<number>();

  filas.forEach((fila, i) => {
    const numFila = i + 2;
    const porClave = new Map(Object.entries(fila).map(([k, v]) => [clave(k), v]));
    if ([...porClave.values()].every((v) => String(v ?? "").trim() === "")) return;

    const numero = Number(porClave.get("lote") ?? porClave.get("nlote") ?? porClave.get("numero"));
    const mangas = [];
    for (let manga = 1; manga <= totalMangas; manga++) {
      const leida = leerManga(porClave, manga);
      if (typeof leida === "string") {
        errores.push(`Fila ${numFila}: ${leida}`);
        return;
      }
      mangas.push({ manga, ...leida });
    }

    const resultado = leerLote({ numero, mangas }, totalMangas);
    if (!resultado.ok) {
      errores.push(`Fila ${numFila}: ${resultado.error}`);
      return;
    }
    if (vistos.has(resultado.lote.numero)) {
      errores.push(`Fila ${numFila}: el lote ${resultado.lote.numero} está repetido`);
      return;
    }
    vistos.add(resultado.lote.numero);
    lotes.push(resultado.lote);
  });

  return { lotes, errores };
}

export function leerLotesDeExcel(buffer: ArrayBuffer, totalMangas: number) {
  const wb = XLSX.read(buffer, { type: "array" });
  const ws = wb.Sheets[wb.SheetNames[0]];
  if (!ws) return { lotes: [], errores: ["El archivo Excel no contiene hojas"] };
  return filasALotes(XLSX.utils.sheet_to_json<Record<string, unknown>>(ws, { defval: "" }), totalMangas);
}

/**
 * Plantilla: una fila por lote (tantos como participantes) y, por manga, una
 * columna con el rol ya puesto (alterno) y otra para el tramo. Incluye una
 * hoja de ejemplo rellenada.
 */
export function plantillaLotes(totalLotes: number, totalMangas: number): Buffer {
  const cabecera = [
    "Lote",
    ...Array.from({ length: totalMangas }, (_, i) => [`Manga ${i + 1} rol`, `Manga ${i + 1} tramo`]).flat(),
  ];
  const fila = (numero: number, tramos: string[]) => {
    const empiezaEn = numero % 2 === 1 ? 1 : 2;
    return [
      numero,
      ...Array.from({ length: totalMangas }, (_, m) => [
        rolPorDefecto(m + 1, empiezaEn) === "pesca" ? "Pesca" : "Controla",
        tramos[m] ?? "",
      ]).flat(),
    ];
  };

  const ws = XLSX.utils.aoa_to_sheet([cabecera, ...Array.from({ length: Math.max(1, totalLotes) }, (_, i) => fila(i + 1, []))]);
  ws["!cols"] = cabecera.map((_, i) => ({ wch: i === 0 ? 6 : 15 }));

  // Ejemplo: el lote 1 pesca en el tramo 2 y el 6 y controla el 3 y el 6;
  // el lote 2 controla al lote 1 en sus mangas y al revés.
  const ejemplo = XLSX.utils.aoa_to_sheet([
    cabecera,
    fila(1, ["2", "3", "6", "6"]),
    fila(2, ["2", "3", "6", "6"]),
  ]);
  ejemplo["!cols"] = ws["!cols"];

  const instrucciones = XLSX.utils.aoa_to_sheet([
    ["Cómo rellenar la plantilla de lotes"],
    ["Una fila por lote: tiene que haber un lote por participante."],
    ["En cada manga hay dos columnas:"],
    ["  · «Manga N rol»: «Pesca» o «Controla» (ya viene puesto en alterno; cámbialo si tu sorteo es distinto)."],
    ["  · «Manga N tramo»: si pesca, el tramo donde pesca; si controla, el tramo que controla."],
    ["En las mangas de control se controla al que pesca en ese tramo en esa manga."],
    ["Mira la hoja «Ejemplo»: el lote 1 pesca en el tramo 2 (manga 1) y controla el tramo 3 (manga 2)."],
    ["Si un número de lote ya existe en la competición, se actualiza; si no, se crea."],
  ]);

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Lotes");
  XLSX.utils.book_append_sheet(wb, ejemplo, "Ejemplo");
  XLSX.utils.book_append_sheet(wb, instrucciones, "Instrucciones");
  return XLSX.write(wb, { type: "buffer", bookType: "xlsx" }) as Buffer;
}

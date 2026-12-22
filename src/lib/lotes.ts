/**
 * Lotes del sorteo. Un lote dice, para cada manga, un tramo y si en ella se
 * pesca o se controla; en las de control se controla al que pesca en ese
 * tramo en esa manga. Por norma general se alterna: quien empieza pescando en
 * la manga 1 pesca en las impares y controla en las pares, y al revés.
 */
import { z } from "zod";
import type { MangaDeLote, RolEnManga } from "@/db/schema/lotes";

export type { MangaDeLote, RolEnManga };

export interface LoteConMangas {
  id?: string;
  numero: number;
  mangas: MangaDeLote[];
}

/** Rol de cada manga si se empieza pescando en la manga 1 o en la 2. */
export function rolPorDefecto(manga: number, empiezaEn: 1 | 2): RolEnManga {
  return manga % 2 === empiezaEn % 2 ? "pesca" : "control";
}

/** Mangas de un lote nuevo: roles alternos y tramos vacíos. */
export function mangasPorDefecto(totalMangas: number, empiezaEn: 1 | 2): MangaDeLote[] {
  return Array.from({ length: Math.max(1, totalMangas) }, (_, i) => ({
    manga: i + 1,
    tramo: "",
    rol: rolPorDefecto(i + 1, empiezaEn),
  }));
}

export function siguienteNumeroLote(lotes: Array<{ numero: number }>): number {
  return lotes.reduce((max, l) => Math.max(max, l.numero), 0) + 1;
}

/** Los lotes nuevos alternan: el 1 empieza pescando en la manga 1, el 2 en la 2… */
export function empiezaEnPorNumero(numero: number): 1 | 2 {
  return numero % 2 === 1 ? 1 : 2;
}

const mangaDeLoteSchema = z.object({
  manga: z.number().int().positive(),
  tramo: z.string().trim().min(1, "Cada manga necesita un tramo").max(100),
  rol: z.enum(["pesca", "control"]),
});

export const loteSchema = z.object({
  numero: z.number({ invalid_type_error: "Número de lote no válido" }).int().positive("Número de lote no válido"),
  mangas: z.array(mangaDeLoteSchema),
});

/** Valida un lote del formulario: una entrada por cada manga de la competición. */
export function leerLote(
  datos: unknown,
  totalMangas: number
): { ok: true; lote: LoteConMangas } | { ok: false; error: string } {
  const parsed = loteSchema.safeParse(datos);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Datos inválidos" };
  const mangas = [...parsed.data.mangas].sort((a, b) => a.manga - b.manga);
  const esperadas = Array.from({ length: totalMangas }, (_, i) => i + 1);
  if (mangas.length !== totalMangas || mangas.some((m, i) => m.manga !== esperadas[i])) {
    return { ok: false, error: `El lote tiene que tener las ${totalMangas} mangas, una vez cada una` };
  }
  return { ok: true, lote: { numero: parsed.data.numero, mangas } };
}

/** Compara tramos sin distinguir mayúsculas ni espacios ("T 2" = "t2"). */
export function claveTramo(tramo: string): string {
  return tramo.toLowerCase().replace(/\s+/g, "");
}

/**
 * Avisos para revisar el sorteo antes de usarlo: tramos con dos pescadores o
 * dos controladores en la misma manga, controles de un tramo donde no pesca
 * nadie y tramos donde se pesca sin que nadie controle.
 */
export function problemasDeLotes(lotes: LoteConMangas[]): string[] {
  const porManga = new Map<number, { pesca: Map<string, number[]>; control: Map<string, number[]>; nombre: Map<string, string> }>();
  for (const lote of lotes) {
    for (const m of lote.mangas) {
      if (!porManga.has(m.manga)) porManga.set(m.manga, { pesca: new Map(), control: new Map(), nombre: new Map() });
      const manga = porManga.get(m.manga)!;
      const clave = claveTramo(m.tramo);
      if (!manga.nombre.has(clave)) manga.nombre.set(clave, m.tramo);
      const lista = manga[m.rol].get(clave) ?? [];
      lista.push(lote.numero);
      manga[m.rol].set(clave, lista);
    }
  }

  const problemas: string[] = [];
  for (const [numManga, manga] of [...porManga].sort((a, b) => a[0] - b[0])) {
    const tramo = (clave: string) => manga.nombre.get(clave) ?? clave;
    const lotesTxt = (nums: number[]) =>
      nums.length === 1 ? `lote ${nums[0]}` : `lotes ${nums.slice(0, -1).join(", ")} y ${nums[nums.length - 1]}`;
    for (const [clave, nums] of manga.pesca) {
      if (nums.length > 1) problemas.push(`Manga ${numManga}: en el tramo ${tramo(clave)} pescan varios lotes (${lotesTxt(nums)})`);
      if (!manga.control.has(clave)) problemas.push(`Manga ${numManga}: nadie controla el tramo ${tramo(clave)}`);
    }
    for (const [clave, nums] of manga.control) {
      if (nums.length > 1) problemas.push(`Manga ${numManga}: el tramo ${tramo(clave)} lo controlan varios lotes (${lotesTxt(nums)})`);
      if (!manga.pesca.has(clave)) problemas.push(`Manga ${numManga}: ${nums.length > 1 ? "los" : "el"} ${lotesTxt(nums)} ${nums.length > 1 ? "controlan" : "controla"} el tramo ${tramo(clave)}, donde no pesca nadie`);
    }
  }
  return problemas;
}

/**
 * Un lote por participante, ni más ni menos: avisa si sobran o faltan lotes
 * y si queda algún pescador sin lote asignado.
 */
export function avisosDeAsignacion(totalLotes: number, totalPescadores: number, sinLote: number): string[] {
  const avisos: string[] = [];
  if (totalLotes < totalPescadores) {
    const faltan = totalPescadores - totalLotes;
    avisos.push(`${faltan === 1 ? "Falta 1 lote" : `Faltan ${faltan} lotes`}: tiene que haber uno por participante (${totalPescadores})`);
  } else if (totalLotes > totalPescadores) {
    const sobran = totalLotes - totalPescadores;
    avisos.push(`${sobran === 1 ? "Sobra 1 lote" : `Sobran ${sobran} lotes`}: tiene que haber uno por participante (${totalPescadores})`);
  }
  if (sinLote > 0) {
    avisos.push(sinLote === 1 ? "Hay 1 pescador sin lote asignado" : `Hay ${sinLote} pescadores sin lote asignado`);
  }
  return avisos;
}

import { z } from "zod";

/**
 * Vista de plicas por manga para los admins: en cada manga salen todos los
 * pescadores, con sus capturas o sin ellas, para revisar que estén todas.
 */

export interface PescadorDePlica {
  id: string;
  nombre: string;
  apellidos?: string;
  plica: string;
  tramo?: string;
  rio?: string;
  /** Quién le controla en esta manga, según los lotes. */
  controlador?: string | null;
  /** No tiene lote asignado: sale en todas las mangas hasta que se le asigne. */
  sinLote?: boolean;
}

export interface CapturaDePlica {
  id: string;
  pescadorId: string;
  manga: number;
  longitudCm: number | string;
  puntos: number;
  valida: boolean;
  hora: string | null;
  tramo?: string;
  rio?: string;
  createdAt: Date | string;
}

export interface FilaPlica {
  pescador: PescadorDePlica;
  capturas: Array<{
    id: string;
    longitudCm: number;
    puntos: number;
    /** false si el juez o el admin la anularon. */
    valida: boolean;
    /** Por debajo de la talla mínima de la competición. */
    bajoTalla: boolean;
    hora: string | null;
  }>;
  /** Capturas no anuladas que llegan a la talla mínima de la competición. */
  validas: number;
  puntos: number;
  mayorCm: number | null;
  /** Tramo y río de la manga (de sus capturas o, si no hay, los del pescador). */
  tramo: string;
  rio: string;
}

/** Mangas de la competición: 1..total (al menos 1). */
export function listaMangas(total: number): number[] {
  const n = Number.isInteger(total) && total > 0 ? total : 1;
  return Array.from({ length: n }, (_, i) => i + 1);
}

/** Manga pedida en la URL si es válida; si no, la primera. */
export function mangaElegida(valor: string | null, total: number): number {
  const manga = Number(valor);
  return listaMangas(total).includes(manga) ? manga : 1;
}

function ordenPlica(a: PescadorDePlica, b: PescadorDePlica): number {
  return a.plica.length - b.plica.length || a.plica.localeCompare(b.plica) || a.nombre.localeCompare(b.nombre);
}

/** Si una captura llega a la talla mínima configurada en la competición. */
export function llegaATalla(longitudCm: number, tallaMinima: number): boolean {
  return longitudCm >= tallaMinima;
}

/**
 * Una fila por pescador (todos, ordenados por nº) con sus capturas de esa
 * manga. Las válidas y la mayor se cuentan con la talla mínima de la
 * competición; los puntos suman todas las capturas no anuladas.
 */
export function plicasDeManga(
  pescadores: PescadorDePlica[],
  capturas: CapturaDePlica[],
  manga: number,
  tallaMinima: number
): FilaPlica[] {
  const deLaManga = capturas
    .filter((c) => c.manga === manga)
    .sort(
      (a, b) =>
        (a.hora ?? "").localeCompare(b.hora ?? "") ||
        new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
    );

  return [...pescadores].sort(ordenPlica).map((pescador) => {
    const suyas = deLaManga.filter((c) => c.pescadorId === pescador.id);
    const noAnuladas = suyas.filter((c) => c.valida);
    const medidas = noAnuladas
      .map((c) => Number(c.longitudCm))
      .filter((cm) => llegaATalla(cm, tallaMinima));
    const conTramo = suyas.find((c) => c.tramo);
    return {
      pescador,
      capturas: suyas.map((c) => ({
        id: c.id,
        longitudCm: Number(c.longitudCm),
        puntos: c.puntos,
        valida: c.valida,
        bajoTalla: !llegaATalla(Number(c.longitudCm), tallaMinima),
        hora: c.hora,
      })),
      validas: medidas.length,
      puntos: noAnuladas.reduce((total, c) => total + c.puntos, 0),
      mayorCm: medidas.length > 0 ? Math.max(...medidas) : null,
      tramo: pescador.tramo || conTramo?.tramo || "",
      rio: conTramo?.rio || pescador.rio || "",
    };
  });
}

/** Resumen de la manga para la pestaña: cuántos pescadores tienen capturas. */
export function resumenManga(filas: FilaPlica[]): { conCapturas: number; total: number } {
  return { conCapturas: filas.filter((f) => f.capturas.length > 0).length, total: filas.length };
}

// ─── Edición de una plica desde el modal ───────────────────────────────────

export const LONGITUD_MAXIMA_EDICION_CM = 200;
export const MAX_CAPTURAS_EDICION = 100;

export const capturaEditadaSchema = z.object({
  /** Sin id es una captura nueva. */
  id: z.string().uuid().optional(),
  longitudCm: z
    .number({ invalid_type_error: "Cada captura necesita una medida" })
    .int("Las medidas son en centímetros enteros")
    .positive("Las medidas tienen que ser mayores que 0")
    .max(LONGITUD_MAXIMA_EDICION_CM, `Medida máxima: ${LONGITUD_MAXIMA_EDICION_CM} cm`),
  valida: z.boolean(),
  hora: z
    .string()
    .regex(/^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/, "Hora no válida (HH:MM)")
    .nullable(),
});

export const plicaEditadaSchema = z
  .array(capturaEditadaSchema)
  .max(MAX_CAPTURAS_EDICION, `Máximo ${MAX_CAPTURAS_EDICION} capturas por plica`);

export type CapturaEditada = z.infer<typeof capturaEditadaSchema>;

/** Lee el JSON del formulario del modal. */
export function leerPlicaEditada(
  json: string
): { ok: true; capturas: CapturaEditada[] } | { ok: false; error: string } {
  let datos: unknown;
  try {
    datos = JSON.parse(json);
  } catch {
    return { ok: false, error: "Datos de la plica no válidos" };
  }
  const parsed = plicaEditadaSchema.safeParse(datos);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Datos inválidos" };
  return { ok: true, capturas: parsed.data };
}

export interface CapturaGuardada {
  id: string;
  longitudCm: number | string;
  valida: boolean;
  hora: string | null;
}

/** Hora en HH:MM para comparar ("09:15:00" y "09:15" son la misma). */
function horaCorta(hora: string | null): string | null {
  return hora ? hora.slice(0, 5) : null;
}

/**
 * Qué hay que crear, cambiar y borrar para que la plica guardada quede como
 * la editada. Un id que no es de esta plica se trata como captura nueva, para
 * que nunca se pueda tocar la captura de otro pescador o de otra manga.
 */
export function planificarEdicionPlica(guardadas: CapturaGuardada[], editadas: CapturaEditada[]) {
  const porId = new Map(guardadas.map((g) => [g.id, g]));
  const crear: Array<Omit<CapturaEditada, "id">> = [];
  const actualizar: Array<CapturaEditada & { id: string }> = [];
  const conservadas = new Set<string>();

  for (const e of editadas) {
    const guardada = e.id ? porId.get(e.id) : undefined;
    if (!guardada || conservadas.has(guardada.id)) {
      crear.push({ longitudCm: e.longitudCm, valida: e.valida, hora: e.hora });
      continue;
    }
    conservadas.add(guardada.id);
    const cambia =
      Number(guardada.longitudCm) !== e.longitudCm ||
      guardada.valida !== e.valida ||
      horaCorta(guardada.hora) !== horaCorta(e.hora);
    if (cambia) actualizar.push({ ...e, id: guardada.id });
  }

  const borrar = guardadas.filter((g) => !conservadas.has(g.id)).map((g) => g.id);
  return { crear, actualizar, borrar };
}

// ─── Quién pesca en cada manga según los lotes ─────────────────────────────

export interface LoteDePlica {
  id: string;
  mangas: Array<{ manga: number; tramo: string; rol: "pesca" | "control" }>;
}

function mismoTramo(a: string, b: string): boolean {
  return a.toLowerCase().replace(/\s+/g, "") === b.toLowerCase().replace(/\s+/g, "");
}

/**
 * Pescadores que salen en la plica de una manga: los que pescan en ella según
 * su lote (con su tramo y quién les controla), los que aún no tienen lote y,
 * para no esconder datos, cualquiera que ya tenga capturas en esa manga.
 */
export function pescadoresDeLaManga<P extends PescadorDePlica & { loteId?: string | null }>(
  pescadores: P[],
  lotes: LoteDePlica[],
  capturas: Array<{ pescadorId: string; manga: number }>,
  manga: number
): P[] {
  const loteDe = (p: P) => (p.loteId ? lotes.find((l) => l.id === p.loteId) : undefined);
  const conCapturas = new Set(capturas.filter((c) => c.manga === manga).map((c) => c.pescadorId));

  const resultado: P[] = [];
  for (const p of pescadores) {
    const lote = loteDe(p);
    if (!lote) {
      resultado.push({ ...p, sinLote: true, controlador: null });
      continue;
    }
    const suManga = lote.mangas.find((m) => m.manga === manga);
    if (suManga?.rol === "pesca") {
      const controla = pescadores.find((otro) => {
        const l = loteDe(otro);
        return l?.mangas.some((m) => m.manga === manga && m.rol === "control" && mismoTramo(m.tramo, suManga.tramo));
      });
      resultado.push({ ...p, tramo: suManga.tramo, controlador: controla?.nombre ?? null });
    } else if (conCapturas.has(p.id)) {
      resultado.push({ ...p, controlador: null });
    }
  }
  return resultado;
}

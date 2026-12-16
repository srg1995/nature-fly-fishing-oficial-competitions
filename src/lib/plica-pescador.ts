/**
 * Plicas desde la vista del pescador.
 *
 * En las mangas que controla, el pescador apunta en el río las capturas del
 * que pesca en su tramo y, al terminar, finaliza la plica. En las que pesca,
 * acepta la plica que le ha hecho su controlador una vez finalizada. La aceptación guarda una «huella» de las capturas: si después
 * cambian (otra captura, una medida corregida o una anulada), deja de valer y
 * hay que volver a aceptarla.
 */
import type { MangaDelPescador } from "./publicacion-mangas";

export interface EstadoParaPlicas {
  /** La competición está en curso. */
  enCurso: boolean;
  /** Cerradas de la 1 a esta. */
  cerradas: number;
}

export type Permiso<T extends object = object> = ({ ok: true } & T) | { ok: false; motivo: string };

function mangaAbierta(manga: number, e: EstadoParaPlicas): string | null {
  if (!e.enCurso) return "La competición no está en curso";
  if (manga <= e.cerradas) return `La manga ${manga} ya está cerrada por la organización`;
  return null;
}

/** Si puede hacer la plica de río de esta manga, y de quién. */
export function puedeAnotar(
  manga: number,
  mangas: readonly MangaDelPescador[],
  e: EstadoParaPlicas
): Permiso<{ tramo: string; controladoId: string; controladoNombre: string }> {
  const m = mangas.find((x) => x.manga === manga);
  if (!m || !m.visible) return { ok: false, motivo: "Esa manga todavía no está publicada" };
  if (m.rol !== "control") return { ok: false, motivo: "En esa manga no controlas a nadie" };
  if (!m.controlaAId) return { ok: false, motivo: "Nadie pesca en el tramo que controlas" };
  const cerrada = mangaAbierta(manga, e);
  if (cerrada) return { ok: false, motivo: cerrada };
  return { ok: true, tramo: m.tramo ?? "", controladoId: m.controlaAId, controladoNombre: m.controlaA ?? "" };
}

/** Si puede aceptar la plica de esta manga: solo en las que pesca y ya finalizada. */
export function puedeAceptar(
  manga: number,
  mangas: readonly MangaDelPescador[],
  e: EstadoParaPlicas,
  finalizada: boolean
): Permiso {
  const m = mangas.find((x) => x.manga === manga);
  if (!m || !m.visible) return { ok: false, motivo: "Esa manga todavía no está publicada" };
  if (m.rol !== "pesca") return { ok: false, motivo: "En esa manga no pescas" };
  const cerrada = mangaAbierta(manga, e);
  if (cerrada) return { ok: false, motivo: cerrada };
  if (!finalizada) return { ok: false, motivo: "Tu controlador todavía no ha finalizado la plica" };
  return { ok: true };
}

/** Si puede finalizar la plica que está haciendo: todo enviado y aún sin finalizar. */
export function puedeFinalizar(finalizada: boolean, pendientesDeEnviar: number): Permiso {
  if (finalizada) return { ok: false, motivo: "La plica ya está finalizada" };
  if (pendientesDeEnviar > 0) return { ok: false, motivo: "Quedan capturas sin enviar: envíalas antes de finalizar" };
  return { ok: true };
}

/** El controlador solo puede enviar capturas de su pescador y de esa manga. */
export function capturasAjenas(
  capturas: ReadonlyArray<{ pescadorId: string; manga: number }>,
  controladoId: string,
  manga: number
): boolean {
  return capturas.some((c) => c.pescadorId !== controladoId || c.manga !== manga);
}

export interface CapturaParaHuella {
  id: string;
  longitudCm: number | string;
  valida: boolean;
}

/** Resumen estable de las capturas de una plica (no depende del orden). */
export function huellaPlica(capturas: readonly CapturaParaHuella[]): string {
  if (capturas.length === 0) return "vacia";
  return capturas
    .map((c) => `${c.id}:${Number(c.longitudCm).toFixed(1)}:${c.valida ? 1 : 0}`)
    .sort()
    .join("|");
}

export type EstadoAceptacion = "pendiente" | "aceptada" | "cambiada";

/** Pendiente si no la ha aceptado; cambiada si se modificó después de aceptarla. */
export function estadoAceptacion(
  huellaGuardada: string | null | undefined,
  capturas: readonly CapturaParaHuella[]
): EstadoAceptacion {
  if (!huellaGuardada) return "pendiente";
  return huellaGuardada === huellaPlica(capturas) ? "aceptada" : "cambiada";
}

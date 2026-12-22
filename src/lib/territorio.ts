/**
 * Territorio de cada participante según el nivel de la competición:
 * - social, provincial y autonómica: solo provincia (opcional); la comunidad
 *   autónoma sale de la provincia.
 * - nacional y open: solo comunidad autónoma (obligatoria en nacional,
 *   opcional en open).
 */
import type { NivelCompeticion } from "@/types";

export type CampoTerritorio = "provincia" | "comunidad";

/** Qué campo de territorio se pide a los participantes en este nivel. */
export function campoTerritorio(nivel: NivelCompeticion): CampoTerritorio {
  return nivel === "nacional" || nivel === "open" ? "comunidad" : "provincia";
}

/** Si el campo de territorio es obligatorio en este nivel. */
export function territorioObligatorio(nivel: NivelCompeticion): boolean {
  return nivel === "nacional";
}

export interface DatosTerritorio {
  provinciaId: number | null;
  comunidadAutonomaId: number | null;
}

/**
 * Deja solo el campo que corresponde al nivel (el otro a null) y comprueba
 * que no falte si es obligatorio. Devuelve los datos limpios o un error.
 */
export function territorioParaNivel(
  nivel: NivelCompeticion,
  datos: DatosTerritorio
): { ok: true; datos: DatosTerritorio } | { ok: false; error: string } {
  if (campoTerritorio(nivel) === "provincia") {
    return { ok: true, datos: { provinciaId: datos.provinciaId, comunidadAutonomaId: null } };
  }
  if (datos.comunidadAutonomaId === null && territorioObligatorio(nivel)) {
    return { ok: false, error: "La comunidad autónoma es obligatoria en competiciones nacionales" };
  }
  return { ok: true, datos: { provinciaId: null, comunidadAutonomaId: datos.comunidadAutonomaId } };
}

// ─── Titulares (solo nacionales) ─────────────────────────────────────────────

/** Titulares por comunidad que puntúan en la clasificación por comunidad. */
export const MAX_TITULARES = 4;

/** En las nacionales cada comunidad elige sus titulares. */
export function usaTitulares(nivel: NivelCompeticion): boolean {
  return nivel === "nacional";
}

/**
 * Comprueba si el participante puede ser titular: solo en nacionales, con
 * comunidad y sin pasar de 4 titulares en su comunidad (sin contarse a sí
 * mismo). Devuelve el error o null si vale.
 */
export function errorTitular(
  nivel: NivelCompeticion,
  candidato: { id?: string; comunidadAutonomaId: number | null; titular: boolean },
  existentes: readonly { id: string; comunidadAutonomaId?: number | null; titular?: boolean }[]
): string | null {
  if (!candidato.titular) return null;
  if (!usaTitulares(nivel)) return "Solo hay titulares en las competiciones nacionales";
  if (candidato.comunidadAutonomaId === null) return "Para ser titular hay que indicar la comunidad autónoma";
  const titulares = existentes.filter(
    (p) => p.id !== candidato.id && p.titular && p.comunidadAutonomaId === candidato.comunidadAutonomaId
  ).length;
  return titulares >= MAX_TITULARES ? `Esa comunidad ya tiene ${MAX_TITULARES} titulares` : null;
}

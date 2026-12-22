/**
 * Publicación de las mangas a los pescadores.
 *
 * Los pescadores no ven dónde pescan ni a quién controlan en una manga hasta
 * que el admin la publica. Para publicar las siguientes (por ejemplo la 3 y la
 * 4), antes tiene que cerrar, tras revisar sus plicas, todas las ya publicadas
 * (la 1 y la 2). Las mangas se publican de dos en dos por defecto.
 */
import { claveTramo, type MangaDeLote } from "./lotes";

export type EstadoManga = "oculta" | "publicada" | "cerrada";

export interface EstadoMangas {
  total: number;
  /** Publicadas de la 1 a esta. */
  visibles: number;
  /** Cerradas de la 1 a esta. */
  cerradas: number;
}

export const MANGAS_POR_BLOQUE = 2;

export function estadoManga(manga: number, e: EstadoMangas): EstadoManga {
  if (manga <= e.cerradas) return "cerrada";
  if (manga <= e.visibles) return "publicada";
  return "oculta";
}

/** Se cierra en orden: la siguiente sin cerrar, si ya está publicada. */
export function mangaQueSePuedeCerrar(e: EstadoMangas): number | null {
  const siguiente = e.cerradas + 1;
  return siguiente <= e.visibles ? siguiente : null;
}

/** Siguiente bloque que se puede publicar, o el motivo por el que aún no. */
export function siguientePublicacion(
  e: EstadoMangas,
  porBloque = MANGAS_POR_BLOQUE
): { desde: number; hasta: number } | { motivo: string } {
  if (e.visibles >= e.total) return { motivo: "Ya están publicadas todas las mangas" };
  if (e.cerradas < e.visibles) {
    const pendientes = Array.from({ length: e.visibles - e.cerradas }, (_, i) => e.cerradas + i + 1);
    return {
      motivo: `Para publicar las siguientes, cierra antes ${pendientes.length === 1 ? "la manga" : "las mangas"} ${pendientes.join(" y ")}`,
    };
  }
  return { desde: e.visibles + 1, hasta: Math.min(e.visibles + porBloque, e.total) };
}

export interface MangaDelPescador {
  manga: number;
  visible: boolean;
  rol?: "pesca" | "control";
  tramo?: string;
  /** En las de control, a quién controla (el que pesca en ese tramo). */
  controlaA?: string | null;
  controlaAId?: string | null;
  /** En las de pesca, quién le controla (el que controla ese tramo). */
  leControla?: string | null;
}

/**
 * «Mis mangas»: en las publicadas, dónde pesca o qué tramo controla (y a
 * quién); las demás salen ocultas hasta que el admin las publique.
 */
export function misMangas(
  pescadorId: string,
  pescadores: Array<{ id: string; nombre: string; loteId: string | null }>,
  lotes: Array<{ id: string; mangas: MangaDeLote[] }>,
  e: EstadoMangas
): MangaDelPescador[] {
  const loteDe = (id: string | null) => (id ? lotes.find((l) => l.id === id) : undefined);
  const yo = pescadores.find((p) => p.id === pescadorId);
  const miLote = loteDe(yo?.loteId ?? null);

  return Array.from({ length: Math.max(1, e.total) }, (_, i) => {
    const manga = i + 1;
    if (manga > e.visibles || !miLote) return { manga, visible: manga <= e.visibles };
    const mia = miLote.mangas.find((m) => m.manga === manga);
    if (!mia) return { manga, visible: true };
    const otroRol = mia.rol === "pesca" ? "control" : "pesca";
    const otro = pescadores.find(
      (p) =>
        p.id !== pescadorId &&
        loteDe(p.loteId)?.mangas.some(
          (m) => m.manga === manga && m.rol === otroRol && claveTramo(m.tramo) === claveTramo(mia.tramo)
        )
    );
    if (mia.rol === "pesca") {
      return { manga, visible: true, rol: "pesca", tramo: mia.tramo, leControla: otro?.nombre ?? null };
    }
    return {
      manga,
      visible: true,
      rol: "control",
      tramo: mia.tramo,
      controlaA: otro?.nombre ?? null,
      controlaAId: otro?.id ?? null,
    };
  });
}

import { db } from "@/db";
import { lotes, participantes, type MangaDeLote } from "@/db/schema";
import { and, asc, eq } from "drizzle-orm";

export interface Lote {
  id: string;
  numero: number;
  mangas: MangaDeLote[];
}

export async function listLotes(competitionId: string): Promise<Lote[]> {
  return db
    .select({ id: lotes.id, numero: lotes.numero, mangas: lotes.mangas })
    .from(lotes)
    .where(eq(lotes.competitionId, competitionId))
    .orderBy(asc(lotes.numero));
}

export async function crearLote(competitionId: string, numero: number, mangas: MangaDeLote[]): Promise<void> {
  await db.insert(lotes).values({ competitionId, numero, mangas });
}

export async function actualizarLote(
  competitionId: string,
  id: string,
  numero: number,
  mangas: MangaDeLote[]
): Promise<boolean> {
  const rows = await db
    .update(lotes)
    .set({ numero, mangas, updatedAt: new Date() })
    .where(and(eq(lotes.id, id), eq(lotes.competitionId, competitionId)))
    .returning({ id: lotes.id });
  return rows.length > 0;
}

export async function borrarLote(competitionId: string, id: string): Promise<void> {
  await db.delete(lotes).where(and(eq(lotes.id, id), eq(lotes.competitionId, competitionId)));
}

/** Pescadores de la competición con su lote (para asignarlos en el sorteo). */
export async function listPescadoresConLote(
  competitionId: string
): Promise<Array<{ id: string; nombre: string; plica: string; loteId: string | null }>> {
  const rows = await db
    .select({
      id: participantes.id,
      nombre: participantes.nombre,
      apellidos: participantes.apellidos,
      plica: participantes.plica,
      loteId: participantes.loteId,
    })
    .from(participantes)
    .where(eq(participantes.competitionId, competitionId))
    .orderBy(asc(participantes.nombre), asc(participantes.apellidos));
  return rows.map(({ apellidos, ...p }) => ({ ...p, nombre: `${p.nombre} ${apellidos}`.trim() }));
}

/**
 * Da el lote a un pescador (o lo deja libre si pescadorId es null). Como cada
 * lote es de un solo pescador, primero se lo quita a quien lo tuviera.
 */
export async function asignarLote(
  competitionId: string,
  loteId: string,
  pescadorId: string | null
): Promise<void> {
  // Sin transacción: el índice único impide que un lote quede con dos pescadores.
  await db
    .update(participantes)
    .set({ loteId: null })
    .where(and(eq(participantes.competitionId, competitionId), eq(participantes.loteId, loteId)));
  if (pescadorId) {
    await db
      .update(participantes)
      .set({ loteId })
      .where(and(eq(participantes.competitionId, competitionId), eq(participantes.id, pescadorId)));
  }
}

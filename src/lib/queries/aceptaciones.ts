import { db } from "@/db";
import { plicaAceptaciones, plicaFinalizaciones } from "@/db/schema";
import { and, eq } from "drizzle-orm";

export interface Aceptacion {
  pescadorId: string;
  manga: number;
  huella: string;
  aceptadaAt: Date;
}

export async function listAceptaciones(competitionId: string, pescadorId?: string): Promise<Aceptacion[]> {
  const filtro = pescadorId
    ? and(eq(plicaAceptaciones.competitionId, competitionId), eq(plicaAceptaciones.pescadorId, pescadorId))
    : eq(plicaAceptaciones.competitionId, competitionId);
  return db
    .select({
      pescadorId: plicaAceptaciones.pescadorId,
      manga: plicaAceptaciones.manga,
      huella: plicaAceptaciones.huella,
      aceptadaAt: plicaAceptaciones.aceptadaAt,
    })
    .from(plicaAceptaciones)
    .where(filtro);
}

/** Guarda (o renueva) la aceptación de la plica de una manga. */
export async function aceptarPlica(competitionId: string, pescadorId: string, manga: number, huella: string): Promise<void> {
  await db
    .insert(plicaAceptaciones)
    .values({ competitionId, pescadorId, manga, huella })
    .onConflictDoUpdate({
      target: [plicaAceptaciones.competitionId, plicaAceptaciones.pescadorId, plicaAceptaciones.manga],
      set: { huella, aceptadaAt: new Date() },
    });
}

export interface Finalizacion {
  pescadorId: string;
  manga: number;
  finalizadaAt: Date;
}

/** Plicas que los controladores han finalizado (de un pescador, o de todos). */
export async function listFinalizaciones(competitionId: string, pescadorId?: string): Promise<Finalizacion[]> {
  const filtro = pescadorId
    ? and(eq(plicaFinalizaciones.competitionId, competitionId), eq(plicaFinalizaciones.pescadorId, pescadorId))
    : eq(plicaFinalizaciones.competitionId, competitionId);
  return db
    .select({
      pescadorId: plicaFinalizaciones.pescadorId,
      manga: plicaFinalizaciones.manga,
      finalizadaAt: plicaFinalizaciones.finalizadaAt,
    })
    .from(plicaFinalizaciones)
    .where(filtro);
}

export async function plicaFinalizada(competitionId: string, pescadorId: string, manga: number): Promise<boolean> {
  const filas = await db
    .select({ manga: plicaFinalizaciones.manga })
    .from(plicaFinalizaciones)
    .where(
      and(
        eq(plicaFinalizaciones.competitionId, competitionId),
        eq(plicaFinalizaciones.pescadorId, pescadorId),
        eq(plicaFinalizaciones.manga, manga)
      )
    )
    .limit(1);
  return filas.length > 0;
}

/** El controlador da por terminada la plica de su pescador en esa manga. */
export async function finalizarPlica(
  competitionId: string,
  pescadorId: string,
  manga: number,
  controladorId: string
): Promise<void> {
  await db
    .insert(plicaFinalizaciones)
    .values({ competitionId, pescadorId, manga, controladorId })
    .onConflictDoNothing();
}

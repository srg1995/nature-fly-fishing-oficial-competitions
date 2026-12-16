import { db } from "@/db";
import { competitionAdmins, competitions, participantes, users } from "@/db/schema";
import { and, asc, eq, isNotNull, sql } from "drizzle-orm";
import type { EstadoCompeticion } from "@/types";

// ─── Admins por competición ──────────────────────────────────────────────────

export async function esAdminDeCompeticion(
  userId: string,
  competitionId: string
): Promise<boolean> {
  const rows = await db
    .select({ userId: competitionAdmins.userId })
    .from(competitionAdmins)
    .where(
      and(
        eq(competitionAdmins.userId, userId),
        eq(competitionAdmins.competitionId, competitionId)
      )
    )
    .limit(1);
  return rows.length > 0;
}

export interface AdminAsignado {
  id: string;
  nombre: string;
  email: string;
}

export async function listAdminsDeCompeticion(
  competitionId: string
): Promise<AdminAsignado[]> {
  return db
    .select({ id: users.id, nombre: users.nombre, email: users.email })
    .from(competitionAdmins)
    .innerJoin(users, eq(users.id, competitionAdmins.userId))
    .where(eq(competitionAdmins.competitionId, competitionId))
    .orderBy(asc(users.nombre));
}

export async function asignarAdmin(competitionId: string, userId: string): Promise<void> {
  await db
    .insert(competitionAdmins)
    .values({ competitionId, userId })
    .onConflictDoNothing();
}

export async function quitarAdmin(competitionId: string, userId: string): Promise<void> {
  await db
    .delete(competitionAdmins)
    .where(
      and(
        eq(competitionAdmins.competitionId, competitionId),
        eq(competitionAdmins.userId, userId)
      )
    );
}

// ─── Pescadores ──────────────────────────────────────────────────────────────

export interface PescadorParaLogin {
  id: string;
  nombre: string;
  usuario: string;
  passwordHash: string;
  competitionId: string;
  estadoCompeticion: EstadoCompeticion;
}

export async function getPescadorPorUsuario(
  usuario: string
): Promise<PescadorParaLogin | null> {
  const rows = await db
    .select({
      id: participantes.id,
      nombre: participantes.nombre,
      usuario: participantes.usuario,
      passwordHash: participantes.passwordHash,
      competitionId: participantes.competitionId,
      estadoCompeticion: competitions.estado,
    })
    .from(participantes)
    .innerJoin(competitions, eq(competitions.id, participantes.competitionId))
    .where(eq(participantes.usuario, usuario))
    .limit(1);

  const row = rows[0];
  if (!row || !row.usuario || !row.passwordHash || !row.competitionId) return null;
  return {
    id: row.id,
    nombre: row.nombre,
    usuario: row.usuario,
    passwordHash: row.passwordHash,
    competitionId: row.competitionId,
    estadoCompeticion: row.estadoCompeticion,
  };
}

export interface EstadoAccesoPescador {
  competitionId: string;
  credencialesAt: Date | null;
  estadoCompeticion: EstadoCompeticion;
}

export async function getEstadoAccesoPescador(
  participanteId: string
): Promise<EstadoAccesoPescador | null> {
  const rows = await db
    .select({
      competitionId: participantes.competitionId,
      credencialesAt: participantes.credencialesAt,
      estadoCompeticion: competitions.estado,
    })
    .from(participantes)
    .innerJoin(competitions, eq(competitions.id, participantes.competitionId))
    .where(eq(participantes.id, participanteId))
    .limit(1);

  const row = rows[0];
  if (!row || !row.competitionId) return null;
  return {
    competitionId: row.competitionId,
    credencialesAt: row.credencialesAt,
    estadoCompeticion: row.estadoCompeticion,
  };
}

export interface ParticipanteCredencial {
  id: string;
  nombre: string;
  plica: string;
  club: string;
  usuario: string | null;
  password: string | null;
  credencialesAt: Date | null;
}

export async function listParticipantesConCredenciales(
  competitionId: string
): Promise<ParticipanteCredencial[]> {
  const rows = await db
    .select({
      id: participantes.id,
      nombre: participantes.nombre,
      apellidos: participantes.apellidos,
      plica: participantes.plica,
      club: participantes.club,
      usuario: participantes.usuario,
      password: participantes.passwordVisible,
      credencialesAt: participantes.credencialesAt,
    })
    .from(participantes)
    .where(eq(participantes.competitionId, competitionId))
    .orderBy(sql`length(${participantes.plica})`, asc(participantes.plica), asc(participantes.nombre));
  // Nombre completo para la tabla y la hoja impresa.
  return rows.map(({ apellidos, ...p }) => ({ ...p, nombre: `${p.nombre} ${apellidos}`.trim() }));
}

/** Todos los usuarios de pescador ya usados en la app (para no repetirlos). */
export async function listUsuariosOcupados(): Promise<Set<string>> {
  const rows = await db
    .select({ usuario: participantes.usuario })
    .from(participantes)
    .where(isNotNull(participantes.usuario));
  return new Set(rows.map((r) => r.usuario).filter((u): u is string => !!u));
}

export async function guardarCredenciales(
  competitionId: string,
  credenciales: Array<{ id: string; usuario: string; password: string; passwordHash: string }>
): Promise<void> {
  const ahora = new Date();
  for (const c of credenciales) {
    await db
      .update(participantes)
      .set({
        usuario: c.usuario,
        passwordHash: c.passwordHash,
        passwordVisible: c.password,
        credencialesAt: ahora,
      })
      .where(and(eq(participantes.id, c.id), eq(participantes.competitionId, competitionId)));
  }
}

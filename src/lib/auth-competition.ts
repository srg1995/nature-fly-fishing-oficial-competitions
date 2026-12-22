import { db } from "@/db";
import { competitions } from "@/db/schema";
import { eq } from "drizzle-orm";
import type { JwtPayload } from "./auth-server";
import type { Competition, UserRole } from "@/types";

/**
 * Authorization helpers for competition-scoped endpoints.
 *
 * Que un admin gestione la competición (tabla `competition_admins`) se
 * comprueba en `hooks.server.ts` para todas las rutas
 * `/panel/competiciones/[id]` y `/api/competiciones/[id]`. Aquí solo se
 * comprueba el rol.
 */

export class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export function toJsonResponse(error: unknown): Response {
  if (error instanceof HttpError) {
    return Response.json({ error: error.message }, { status: error.status });
  }
  console.error(error);
  return Response.json({ error: "Error interno" }, { status: 500 });
}

export async function loadCompetition(competitionId: string): Promise<Competition> {
  const rows = await db
    .select()
    .from(competitions)
    .where(eq(competitions.id, competitionId))
    .limit(1);

  if (rows.length === 0) {
    throw new HttpError(404, "Competición no encontrada");
  }
  return rows[0] as unknown as Competition;
}

export function requireSuperAdmin(session: JwtPayload | null): JwtPayload {
  if (!session) throw new HttpError(401, "No autorizado");
  if (session.rol !== "super_admin") {
    throw new HttpError(403, "Requiere rol super_admin");
  }
  return session;
}

export function requireAnySession(session: JwtPayload | null): JwtPayload {
  if (!session) throw new HttpError(401, "No autorizado");
  return session;
}

export async function requireCompetitionRole(
  session: JwtPayload | null,
  competitionId: string,
  ...allowed: UserRole[]
): Promise<{ session: JwtPayload; competition: Competition }> {
  const safeSession = requireAnySession(session);
  const competition = await loadCompetition(competitionId);

  const rol = safeSession.rol;
  if (rol === "super_admin") {
    return { session: safeSession, competition };
  }
  // Los pescadores no usan estas rutas: su acceso va por las rutas del pescador.
  if (rol === "pescador") {
    throw new HttpError(403, "Permisos insuficientes");
  }
  if (allowed.length > 0 && !allowed.includes(rol)) {
    throw new HttpError(403, "Permisos insuficientes");
  }
  return { session: safeSession, competition };
}

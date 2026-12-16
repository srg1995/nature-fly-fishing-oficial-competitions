import { SignJWT, jwtVerify } from "jose";
import type { SessionRole } from "@/types";

const JWT_SECRET = new TextEncoder().encode(
  process.env.JWT_SECRET ?? "dev-secret-please-change-in-production"
);

export const AUTH_COOKIE = "ff_session";

const ROLES: readonly SessionRole[] = [
  "super_admin",
  "admin",
  "organizador",
  "juez",
  "pescador",
];

/**
 * Sesión firmada en la cookie.
 * - Staff (super_admin, admin): `sub` es el id de `users` y `email` su email.
 * - Pescador: `sub` es el id de `participantes`, `email` su usuario
 *   (p. ej. `kzt4-007`) y `competitionId` la única competición a la que accede.
 */
export interface JwtPayload {
  sub: string;
  email: string;
  nombre: string;
  rol: SessionRole;
  competitionId?: string;
  iat: number;
  exp: number;
}

export type SessionInput = Omit<JwtPayload, "iat" | "exp">;

export async function signToken(payload: SessionInput): Promise<string> {
  return new SignJWT({ ...payload })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(payload.rol === "pescador" ? "24h" : "8h")
    .sign(JWT_SECRET);
}

function esRol(valor: unknown): valor is SessionRole {
  return typeof valor === "string" && (ROLES as readonly string[]).includes(valor);
}

export async function verifyToken(token: string): Promise<JwtPayload | null> {
  try {
    const { payload } = await jwtVerify(token, JWT_SECRET);
    if (
      typeof payload.sub !== "string" ||
      typeof payload.email !== "string" ||
      typeof payload.nombre !== "string" ||
      !esRol(payload.rol) ||
      typeof payload.iat !== "number" ||
      typeof payload.exp !== "number"
    ) {
      return null;
    }

    const competitionId = payload.competitionId;
    if (payload.rol === "pescador" && typeof competitionId !== "string") {
      return null;
    }

    return {
      sub: payload.sub,
      email: payload.email,
      nombre: payload.nombre,
      rol: payload.rol,
      ...(typeof competitionId === "string" ? { competitionId } : {}),
      iat: payload.iat,
      exp: payload.exp,
    };
  } catch {
    return null;
  }
}

export const AUTH_COOKIE_MAX_AGE = {
  staff: 60 * 60 * 8,
  pescador: 60 * 60 * 24,
} as const;

import type { JwtPayload } from "./auth-server";

/**
 * Reglas de acceso por rol (sin base de datos, para poder probarlas):
 * - super_admin: todo.
 * - admin: solo las competiciones que tiene asignadas.
 * - pescador: solo su página y las rutas públicas de su competición.
 */

const UUID = "[0-9a-fA-F-]{36}";
const RUTA_COMPETICION = new RegExp(`^/(panel|api)/competiciones/(${UUID})(?:/|$)`);

export interface RutaDeCompeticion {
  tipo: "panel" | "api";
  competitionId: string;
}

/** Si la ruta es de una competición concreta del panel o de la API, la devuelve. */
export function competicionDeRuta(path: string): RutaDeCompeticion | null {
  const m = RUTA_COMPETICION.exec(path);
  if (!m) return null;
  return { tipo: m[1] as "panel" | "api", competitionId: m[2] };
}

export function esSuperAdmin(session: JwtPayload | null): boolean {
  return session?.rol === "super_admin";
}

export function esPescador(session: JwtPayload | null): boolean {
  return session?.rol === "pescador";
}

/** Página de inicio de cada tipo de sesión. */
export function inicioDeSesion(session: JwtPayload): string {
  return esPescador(session) ? "/pescador" : "/panel";
}

/** Rutas del panel reservadas al superadmin. */
export function esRutaSoloSuperAdmin(path: string): boolean {
  return [
    "/panel/competiciones/nueva",
    "/panel/usuarios",
  ].some((r) => path === r || path.startsWith(`${r}/`));
}

/** Rutas de la API a las que puede llamar un pescador. */
export function esApiPermitidaParaPescador(path: string): boolean {
  return path.startsWith("/api/auth/") || path.startsWith("/api/public/");
}

/**
 * La sesión de un pescador sigue valiendo si su competición no está archivada
 * y no se le ha generado otra contraseña después de iniciar sesión.
 */
export function sesionPescadorVigente(
  session: JwtPayload,
  estado: {
    competitionId: string;
    credencialesAt: Date | null;
    estadoCompeticion: string;
  } | null
): boolean {
  if (!estado) return false;
  if (estado.competitionId !== session.competitionId) return false;
  if (estado.estadoCompeticion === "archivada") return false;
  if (!estado.credencialesAt) return false;
  // iat va en segundos; se redondea hacia abajo, de ahí el margen de 1 s.
  return session.iat * 1000 >= estado.credencialesAt.getTime() - 1000;
}

/** Filtro del listado de competiciones: el admin solo ve las suyas. */
export function filtroCompeticionesDeSesion(session: JwtPayload): { adminUserId?: string } {
  return esSuperAdmin(session) ? {} : { adminUserId: session.sub };
}

/** Roles de staff que cuentan como admin (organizador y juez son roles antiguos ya fusionados). */
const ROLES_ADMIN = ["admin", "organizador", "juez"];

export interface UsuarioConRol {
  id: string;
  rol: string;
}

/** Usuarios que se pueden asignar como admins de una competición. */
export function adminsAsignables<T extends UsuarioConRol>(usuarios: T[]): T[] {
  return usuarios.filter((u) => ROLES_ADMIN.includes(u.rol));
}

/**
 * Se queda con los ids pedidos que son admins de verdad, sin repetir.
 * Evita asignar a un superadmin, a un id inventado o dos veces al mismo.
 */
export function filtrarAdminIds(pedidos: string[], usuarios: UsuarioConRol[]): string[] {
  const validos = new Set(adminsAsignables(usuarios).map((u) => u.id));
  return [...new Set(pedidos)].filter((id) => validos.has(id));
}

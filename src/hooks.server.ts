import { AUTH_COOKIE, verifyToken } from "$lib/auth-server";
import {
  competicionDeRuta,
  esApiPermitidaParaPescador,
  esPescador,
  esRutaSoloSuperAdmin,
  esSuperAdmin,
  inicioDeSesion,
  sesionPescadorVigente,
} from "$lib/acceso";
import { esAdminDeCompeticion, getEstadoAccesoPescador } from "$lib/queries/acceso";
import { redirect, type Handle } from "@sveltejs/kit";

function prohibido(mensaje: string, status = 403): Response {
  return Response.json({ error: mensaje }, { status });
}

export const handle: Handle = async ({ event, resolve }) => {
  const token = event.cookies.get(AUTH_COOKIE);
  let session = token ? await verifyToken(token) : null;

  if (session && esPescador(session)) {
    const estado = await getEstadoAccesoPescador(session.sub);
    if (!sesionPescadorVigente(session, estado)) {
      event.cookies.delete(AUTH_COOKIE, { path: "/" });
      session = null;
    }
  }
  event.locals.session = session;

  const path = event.url.pathname;
  const isPanelPath = path === "/panel" || path.startsWith("/panel/");
  const isPescadorPath = path === "/pescador" || path.startsWith("/pescador/");

  if (path === "/") {
    throw redirect(302, session ? inicioDeSesion(session) : "/login");
  }

  if (path === "/login" && session) {
    throw redirect(302, inicioDeSesion(session));
  }

  if (!session) {
    if (isPanelPath || isPescadorPath) {
      throw redirect(302, `/login?next=${encodeURIComponent(path)}`);
    }
    return resolve(event);
  }

  if (esPescador(session)) {
    if (isPanelPath) throw redirect(302, "/pescador");
    if (path.startsWith("/api/") && !esApiPermitidaParaPescador(path)) {
      return prohibido("Permisos insuficientes");
    }
    return resolve(event);
  }

  // Staff (super_admin o admin) a partir de aquí.
  if (isPescadorPath) throw redirect(302, "/panel");

  if (esSuperAdmin(session)) return resolve(event);

  if (esRutaSoloSuperAdmin(path)) throw redirect(302, "/panel");

  const ruta = competicionDeRuta(path);
  if (ruta && !(await esAdminDeCompeticion(session.sub, ruta.competitionId))) {
    if (ruta.tipo === "api") return prohibido("No gestionas esta competición");
    throw redirect(302, "/panel/competiciones");
  }

  return resolve(event);
};

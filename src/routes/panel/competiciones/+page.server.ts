import { filtroCompeticionesDeSesion } from "$lib/acceso";
import { listCompetitions } from "$lib/queries/competitions";
import { redirect } from "@sveltejs/kit";

export const load = async ({ locals }) => {
  if (!locals.session) throw redirect(302, "/login");
  const competitions = await listCompetitions(filtroCompeticionesDeSesion(locals.session));
  return { competitions, esSuperAdmin: locals.session.rol === "super_admin" };
};

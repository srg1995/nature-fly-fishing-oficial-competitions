import { createAuditEntry, getAuditLog, getUsers } from "$lib/db";
import { asignarAdmin, listAdminsDeCompeticion, quitarAdmin } from "$lib/queries/acceso";
import { leerFormularioMapa, unirTramos } from "$lib/mapas";
import { getCompetitionById, updateCompetition } from "$lib/queries/competitions";
import { listLotes } from "$lib/queries/lotes";
import { error, fail, redirect } from "@sveltejs/kit";

export const load = async ({ params, locals }) => {
  if (!locals.session) throw redirect(302, "/login");

  const rol = locals.session.rol;
  if (rol !== "admin" && rol !== "super_admin") {
    throw redirect(302, `/panel/competiciones/${params.competitionId}`);
  }

  const esSuperAdmin = rol === "super_admin";
  const [competition, lotes, admins, audit, users] = await Promise.all([
    getCompetitionById(params.competitionId),
    listLotes(params.competitionId),
    listAdminsDeCompeticion(params.competitionId),
    getAuditLog(params.competitionId, 100),
    esSuperAdmin ? getUsers() : Promise.resolve([]),
  ]);

  if (!competition) throw error(404, "Competición no encontrada");
  // Los tramos del sorteo que no estén en la lista también salen, para ponerles su punto.
  const tramosMapa = unirTramos(
    competition.tramosMapa,
    competition.tramos,
    lotes.flatMap((l) => l.mangas.map((m) => m.tramo)).sort((a, b) => a.localeCompare(b, "es", { numeric: true }))
  );

  const asignados = new Set(admins.map((a) => a.id));
  const disponibles = users.filter((u) => u.rol === "admin" && !asignados.has(u.id));

  return { mapaUrl: competition.mapaUrl, tramosMapa, admins, audit, disponibles, esSuperAdmin };
};

function exigirSuperAdmin(locals: App.Locals) {
  if (!locals.session) throw redirect(302, "/login");
  return locals.session.rol === "super_admin" ? locals.session : null;
}

export const actions = {
  /** Guarda el mapa general y el punto y aparcamiento de cada tramo. */
  guardarMapa: async ({ request, params, locals }) => {
    if (!locals.session) throw redirect(302, "/login");
    const { rol, sub } = locals.session;
    if (rol !== "admin" && rol !== "super_admin") return fail(403, { error: "Solo los admins editan el mapa" });

    const mapa = leerFormularioMapa(await request.formData());
    if (!mapa.ok) return fail(400, { error: mapa.error });
    const { mapaUrl, tramos, tramosMapa } = mapa;

    const antes = await getCompetitionById(params.competitionId);
    if (!antes) return fail(404, { error: "Competición no encontrada" });
    await updateCompetition(params.competitionId, { mapaUrl, tramos, tramosMapa });
    await createAuditEntry({
      competitionId: params.competitionId,
      userId: sub,
      accion: "EDITAR_MAPA",
      tabla: "competitions",
      registroId: params.competitionId,
      datosAnteriores: { mapaUrl: antes.mapaUrl, tramos: antes.tramos, tramosMapa: antes.tramosMapa },
      datosNuevos: { mapaUrl, tramos, tramosMapa },
    });
    return { mapaGuardado: true };
  },

  asignar: async ({ request, params, locals }) => {
    const session = exigirSuperAdmin(locals);
    if (!session) return fail(403, { error: "Solo el superadmin asigna admins" });
    const userId = String((await request.formData()).get("userId") ?? "");
    if (!userId) return fail(400, { error: "Elige un admin" });

    await asignarAdmin(params.competitionId, userId);
    await createAuditEntry({
      competitionId: params.competitionId,
      userId: session.sub,
      accion: "ASIGNAR_ADMIN",
      tabla: "competition_admins",
      registroId: userId,
      datosAnteriores: null,
      datosNuevos: { userId },
    });
    return { ok: true };
  },

  quitar: async ({ request, params, locals }) => {
    const session = exigirSuperAdmin(locals);
    if (!session) return fail(403, { error: "Solo el superadmin quita admins" });
    const userId = String((await request.formData()).get("userId") ?? "");
    if (!userId) return fail(400, { error: "Falta el admin" });

    await quitarAdmin(params.competitionId, userId);
    await createAuditEntry({
      competitionId: params.competitionId,
      userId: session.sub,
      accion: "QUITAR_ADMIN",
      tabla: "competition_admins",
      registroId: userId,
      datosAnteriores: { userId },
      datosNuevos: null,
    });
    return { ok: true };
  },
};

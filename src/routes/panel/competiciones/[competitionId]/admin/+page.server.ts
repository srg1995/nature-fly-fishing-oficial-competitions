import { createAuditEntry, getAuditLog, getUsers } from "$lib/db";
import { asignarAdmin, listAdminsDeCompeticion, quitarAdmin } from "$lib/queries/acceso";
import { fail, redirect } from "@sveltejs/kit";

export const load = async ({ params, locals }) => {
  if (!locals.session) throw redirect(302, "/login");

  const rol = locals.session.rol;
  if (rol !== "admin" && rol !== "super_admin") {
    throw redirect(302, `/panel/competiciones/${params.competitionId}`);
  }

  const esSuperAdmin = rol === "super_admin";
  const [admins, audit, users] = await Promise.all([
    listAdminsDeCompeticion(params.competitionId),
    getAuditLog(params.competitionId, 100),
    esSuperAdmin ? getUsers() : Promise.resolve([]),
  ]);

  const asignados = new Set(admins.map((a) => a.id));
  const disponibles = users.filter((u) => u.rol === "admin" && !asignados.has(u.id));

  return { admins, audit, disponibles, esSuperAdmin };
};

function exigirSuperAdmin(locals: App.Locals) {
  if (!locals.session) throw redirect(302, "/login");
  return locals.session.rol === "super_admin" ? locals.session : null;
}

export const actions = {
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

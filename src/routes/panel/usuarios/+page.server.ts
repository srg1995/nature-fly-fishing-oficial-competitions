import { deleteUser, getUsers } from "$lib/db";
import { crearAdminDesdeFormulario } from "$lib/server/alta-admin";
import { fail, redirect } from "@sveltejs/kit";

function exigirSuperAdmin(locals: App.Locals) {
  if (!locals.session || locals.session.rol !== "super_admin") throw redirect(302, "/panel");
  return locals.session;
}

export const load = async ({ locals }) => {
  const session = exigirSuperAdmin(locals);
  return { users: await getUsers(), yo: session.sub };
};

export const actions = {
  crear: async ({ request, locals }) => {
    exigirSuperAdmin(locals);
    const resultado = await crearAdminDesdeFormulario(await request.formData());
    if (!resultado.ok) return fail(400, { error: resultado.error });
    return { creado: resultado.admin.email };
  },

  borrar: async ({ request, locals }) => {
    const session = exigirSuperAdmin(locals);
    const id = String((await request.formData()).get("id") ?? "");
    const users = await getUsers();
    const user = users.find((u) => u.id === id);
    if (!user) return fail(404, { error: "Usuario no encontrado" });
    if (user.id === session.sub || user.rol === "super_admin") {
      return fail(400, { error: "No se puede borrar a un superadmin" });
    }
    await deleteUser(id);
    return { ok: true };
  },
};

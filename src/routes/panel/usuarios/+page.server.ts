import { createUser, deleteUser, getUsers } from "$lib/db";
import { createUserSchema } from "$lib/validations";
import { fail, redirect } from "@sveltejs/kit";
import bcrypt from "bcryptjs";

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
    const form = await request.formData();
    const parsed = createUserSchema.safeParse({
      nombre: String(form.get("nombre") ?? "").trim(),
      email: String(form.get("email") ?? "").trim().toLowerCase(),
      password: String(form.get("password") ?? ""),
    });
    if (!parsed.success) {
      return fail(400, { error: parsed.error.issues[0]?.message ?? "Datos inválidos" });
    }
    try {
      await createUser({
        ...parsed.data,
        passwordHash: await bcrypt.hash(parsed.data.password, 12),
      });
    } catch {
      return fail(400, { error: "Ya existe un usuario con ese email" });
    }
    return { creado: parsed.data.email };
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

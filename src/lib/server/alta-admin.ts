import { createUser } from "$lib/db";
import { createUserSchema } from "$lib/validations";
import type { User } from "@/types";
import bcrypt from "bcryptjs";

export type ResultadoAltaAdmin = { ok: true; admin: User } | { ok: false; error: string };

/** Crea un admin con los campos nombre, email y password del formulario. */
export async function crearAdminDesdeFormulario(form: FormData): Promise<ResultadoAltaAdmin> {
  const parsed = createUserSchema.safeParse({
    nombre: String(form.get("nombre") ?? "").trim(),
    email: String(form.get("email") ?? "").trim().toLowerCase(),
    password: String(form.get("password") ?? ""),
  });
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Datos inválidos" };
  }
  try {
    const admin = await createUser({
      ...parsed.data,
      passwordHash: await bcrypt.hash(parsed.data.password, 12),
    });
    return { ok: true, admin };
  } catch {
    return { ok: false, error: "Ya existe un usuario con ese email" };
  }
}

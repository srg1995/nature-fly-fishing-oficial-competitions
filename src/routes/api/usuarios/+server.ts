import { requireSuperAdmin, toJsonResponse } from "$lib/auth-competition";
import { createUser, getUsers } from "$lib/db";
import { createUserSchema } from "$lib/validations";
import bcrypt from "bcryptjs";
import type { RequestHandler } from "./$types";

export const GET: RequestHandler = async ({ locals }) => {
  try {
    requireSuperAdmin(locals.session);
    return Response.json({ data: await getUsers() });
  } catch (error) {
    return toJsonResponse(error);
  }
};

export const POST: RequestHandler = async ({ request, locals }) => {
  try {
    requireSuperAdmin(locals.session);
    const parsed = createUserSchema.safeParse(await request.json());
    if (!parsed.success) {
      return Response.json(
        { error: "Datos inválidos", details: parsed.error.flatten().fieldErrors },
        { status: 400 }
      );
    }
    const user = await createUser({
      email: parsed.data.email,
      nombre: parsed.data.nombre,
      passwordHash: await bcrypt.hash(parsed.data.password, 12),
      rol: parsed.data.rol,
    });
    return Response.json({ data: user }, { status: 201 });
  } catch (error) {
    return toJsonResponse(error);
  }
};

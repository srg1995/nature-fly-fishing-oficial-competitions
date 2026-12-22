import { AUTH_COOKIE, AUTH_COOKIE_MAX_AGE, signToken, type SessionInput } from "$lib/auth-server";
import { esUsuarioDePescador, normalizarUsuario } from "$lib/credenciales";
import { getUserByEmail } from "$lib/db";
import { getPescadorPorUsuario } from "$lib/queries/acceso";
import { loginSchema } from "$lib/validations";
import { json } from "@sveltejs/kit";
import type { RequestEvent } from "@sveltejs/kit";
import bcrypt from "bcryptjs";

const CREDENCIALES_INCORRECTAS = "Usuario o contraseña incorrectos";

/** Busca la cuenta (staff por email, pescador por usuario) y comprueba la contraseña. */
async function autenticar(usuario: string, password: string): Promise<SessionInput | null> {
  if (esUsuarioDePescador(usuario)) {
    const pescador = await getPescadorPorUsuario(normalizarUsuario(usuario));
    if (!pescador || pescador.estadoCompeticion === "archivada") return null;
    if (!(await bcrypt.compare(password.trim().toLowerCase(), pescador.passwordHash))) return null;
    return {
      sub: pescador.id,
      email: pescador.usuario,
      nombre: pescador.nombre,
      rol: "pescador",
      competitionId: pescador.competitionId,
    };
  }

  const user = await getUserByEmail(usuario);
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) return null;
  return { sub: user.id, email: user.email, nombre: user.nombre, rol: user.rol };
}

export async function POST({ request, cookies }: RequestEvent) {
  try {
    const body: unknown = await request.json();
    const parsed = loginSchema.safeParse(body);

    if (!parsed.success) {
      return json(
        { error: "Datos inválidos", details: parsed.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const session = await autenticar(parsed.data.usuario, parsed.data.password);
    if (!session) {
      return json({ error: CREDENCIALES_INCORRECTAS }, { status: 401 });
    }

    const esPescador = session.rol === "pescador";
    const token = await signToken(session);

    cookies.set(AUTH_COOKIE, token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: esPescador ? AUTH_COOKIE_MAX_AGE.pescador : AUTH_COOKIE_MAX_AGE.staff,
      path: "/",
    });

    return json({
      data: {
        user: { id: session.sub, email: session.email, nombre: session.nombre, rol: session.rol },
        redirect: esPescador ? "/pescador" : "/panel",
      },
    });
  } catch (error) {
    console.error("Login error:", error);
    return json({ error: "Error en el servidor" }, { status: 500 });
  }
}

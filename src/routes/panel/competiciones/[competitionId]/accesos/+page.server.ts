import { createAuditEntry } from "$lib/db";
import {
  enlaceLoginConCredenciales,
  esCodigoAccesoValido,
  generarPassword,
  planificarCredenciales,
} from "$lib/credenciales";
import { guardarCredenciales, listParticipantesConCredenciales } from "$lib/queries/acceso";
import { getCompetitionById, updateCompetition } from "$lib/queries/competitions";
import { error, fail, redirect } from "@sveltejs/kit";
import bcrypt from "bcryptjs";
import QRCode from "qrcode";

/** Coste de bcrypt para las contraseñas de pescador: se generan decenas de golpe. */
const COSTE_HASH_PESCADOR = 8;

export interface HojaCredencial {
  nombre: string;
  plica: string;
  club: string;
  usuario: string;
  password: string;
  qrSvg: string;
}

function exigirAdmin(locals: App.Locals) {
  const session = locals.session;
  if (!session) throw redirect(302, "/login");
  if (session.rol !== "admin" && session.rol !== "super_admin") {
    throw error(403, "Permisos insuficientes");
  }
  return session;
}

export const load = async ({ params, locals }) => {
  exigirAdmin(locals);
  const participantes = await listParticipantesConCredenciales(params.competitionId);
  return { participantes };
};

async function generar(
  competitionId: string,
  userId: string,
  origen: string,
  soloIds: (id: string, tieneCredencial: boolean) => boolean
) {
  const competition = await getCompetitionById(competitionId);
  if (!competition) throw error(404, "Competición no encontrada");

  const todos = await listParticipantesConCredenciales(competitionId);
  const plan = planificarCredenciales(competition.codigoAcceso, todos);
  const elegidos = plan.asignables.filter((a) => {
    const p = todos.find((t) => t.id === a.id);
    return soloIds(a.id, !!p?.credencialesAt);
  });

  const hoja: HojaCredencial[] = [];
  const guardar: Array<{ id: string; usuario: string; passwordHash: string }> = [];
  for (const a of elegidos) {
    const password = generarPassword();
    guardar.push({
      id: a.id,
      usuario: a.usuario,
      passwordHash: await bcrypt.hash(password, COSTE_HASH_PESCADOR),
    });
    const p = todos.find((t) => t.id === a.id);
    hoja.push({
      nombre: a.nombre,
      plica: a.plica,
      club: p?.club ?? "",
      usuario: a.usuario,
      password,
      qrSvg: await QRCode.toString(enlaceLoginConCredenciales(origen, a.usuario, password), {
        type: "svg",
        margin: 1,
        width: 120,
      }),
    });
  }

  await guardarCredenciales(competitionId, guardar);
  if (guardar.length > 0) {
    await createAuditEntry({
      competitionId,
      userId,
      accion: "GENERAR_CREDENCIALES",
      tabla: "participantes",
      registroId: null,
      datosAnteriores: null,
      datosNuevos: { participantes: guardar.map((g) => g.id) },
    });
  }

  return { hoja, errores: plan.errores };
}

export const actions = {
  /** Genera usuario y contraseña a quien no los tiene todavía. */
  faltan: async ({ params, locals, url }) => {
    const session = exigirAdmin(locals);
    return generar(params.competitionId, session.sub, url.origin, (_id, tiene) => !tiene);
  },

  /** Genera contraseñas nuevas para todos (las anteriores dejan de valer). */
  todos: async ({ params, locals, url }) => {
    const session = exigirAdmin(locals);
    return generar(params.competitionId, session.sub, url.origin, () => true);
  },

  /** Contraseña nueva para un solo pescador (por ejemplo, si pierde el papel). */
  uno: async ({ params, locals, url, request }) => {
    const session = exigirAdmin(locals);
    const id = String((await request.formData()).get("id") ?? "");
    if (!id) return fail(400, { error: "Falta el pescador" });
    return generar(params.competitionId, session.sub, url.origin, (pid) => pid === id);
  },

  /** Cambia el código de la competición (solo antes de generar credenciales). */
  codigo: async ({ params, locals, request }) => {
    exigirAdmin(locals);
    const codigo = String((await request.formData()).get("codigo") ?? "").trim().toLowerCase();
    if (!esCodigoAccesoValido(codigo)) {
      return fail(400, { error: "El código debe tener de 2 a 12 letras minúsculas o números" });
    }
    const participantes = await listParticipantesConCredenciales(params.competitionId);
    if (participantes.some((p) => p.usuario)) {
      return fail(400, {
        error: "Ya hay credenciales generadas con el código actual: no se puede cambiar",
      });
    }
    try {
      await updateCompetition(params.competitionId, { codigoAcceso: codigo });
    } catch {
      return fail(400, { error: "Ese código ya lo usa otra competición" });
    }
    return { codigoCambiado: codigo };
  },
};

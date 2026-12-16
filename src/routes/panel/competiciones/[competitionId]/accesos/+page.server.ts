import { listParticipantesConCredenciales } from "$lib/queries/acceso";
import { getCompetitionById } from "$lib/queries/competitions";
import { emitirCredenciales } from "$lib/server/credenciales-pescador";
import { error, fail, redirect } from "@sveltejs/kit";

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
  elegir: (id: string, tieneCredencial: boolean) => boolean
) {
  const competition = await getCompetitionById(competitionId);
  if (!competition) throw error(404, "Competición no encontrada");

  const todos = await listParticipantesConCredenciales(competitionId);
  const pescadores = todos
    .filter((p) => elegir(p.id, !!p.credencialesAt))
    .map((p) => ({ id: p.id, nombre: p.nombre, plica: p.plica, usuario: p.usuario }));
  const generadas = await emitirCredenciales({ competitionId, userId, pescadores });
  return { generadas: generadas.length };
}

export const actions = {
  /** Genera usuario y contraseña a quien no los tiene todavía. */
  faltan: async ({ params, locals }) => {
    const session = exigirAdmin(locals);
    return generar(params.competitionId, session.sub, (_id, tiene) => !tiene);
  },

  /** Genera contraseñas nuevas para todos (las anteriores dejan de valer). */
  todos: async ({ params, locals }) => {
    const session = exigirAdmin(locals);
    return generar(params.competitionId, session.sub, () => true);
  },

  /** Contraseña nueva para un solo pescador (por ejemplo, si pierde el papel). */
  uno: async ({ params, locals, request }) => {
    const session = exigirAdmin(locals);
    const id = String((await request.formData()).get("id") ?? "");
    if (!id) return fail(400, { error: "Falta el pescador" });
    return generar(params.competitionId, session.sub, (pid) => pid === id);
  },
};

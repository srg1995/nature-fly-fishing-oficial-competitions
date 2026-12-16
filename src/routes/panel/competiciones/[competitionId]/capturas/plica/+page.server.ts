import { createAuditEntry, createCatchesFromPlica, getCatches, getParticipantes } from "$lib/db";
import { buscarPorPlica, parsearMedidas, resumirPlica } from "$lib/plica";
import { getCompetitionById } from "$lib/queries/competitions";
import { fail, redirect } from "@sveltejs/kit";
import type { Actions, PageServerLoad } from "./$types";

const ROLES_REGISTRO = ["admin", "organizador", "juez", "super_admin"];

export const load: PageServerLoad = async ({ params }) => {
  const [participantes, capturas] = await Promise.all([
    getParticipantes(params.competitionId),
    getCatches(params.competitionId),
  ]);
  // Para avisar si una plica ya se metió: nº de capturas por pescador y manga
  const registradas: Record<string, number> = {};
  for (const c of capturas) {
    const clave = `${c.pescadorId}:${c.manga}`;
    registradas[clave] = (registradas[clave] ?? 0) + 1;
  }
  return {
    participantes: participantes.map((p) => ({
      id: p.id,
      nombre: p.nombre,
      plica: p.plica,
      club: p.club,
      tramo: p.tramo,
      rio: p.rio,
    })),
    registradas,
  };
};

export const actions: Actions = {
  default: async ({ request, params, locals }) => {
    if (!locals.session) throw redirect(302, "/login");
    if (!ROLES_REGISTRO.includes(locals.session.rol)) {
      return fail(403, { error: "Permisos insuficientes" });
    }

    const form = await request.formData();
    const plica = String(form.get("plica") ?? "");
    const manga = Number(form.get("manga") ?? 0);
    const observaciones = String(form.get("observaciones") ?? "").slice(0, 500);

    const competition = await getCompetitionById(params.competitionId);
    if (!competition) return fail(404, { error: "Competición no encontrada" });

    if (!Number.isInteger(manga) || manga < 1 || manga > competition.totalMangas) {
      return fail(400, { error: `La manga debe estar entre 1 y ${competition.totalMangas}` });
    }

    const participante = buscarPorPlica(await getParticipantes(params.competitionId), plica);
    if (!participante) return fail(400, { error: `No hay ningún participante con la plica "${plica}"` });

    const { medidas, errores } = parsearMedidas(String(form.get("medidas") ?? ""));
    if (errores.length > 0) return fail(400, { error: errores.join(". ") });
    if (medidas.length === 0) return fail(400, { error: "La plica no tiene ninguna medida" });

    const capturas = await createCatchesFromPlica(params.competitionId, {
      pescadorId: participante.id,
      manga,
      tramo: participante.tramo,
      rio: participante.rio,
      longitudes: medidas,
      observaciones,
      juezId: locals.session.sub,
    });

    await createAuditEntry({
      competitionId: params.competitionId,
      userId: locals.session.sub,
      accion: "CREATE_PLICA",
      tabla: "catch_records",
      registroId: null,
      datosAnteriores: null,
      datosNuevos: { plica: participante.plica, pescadorId: participante.id, manga, medidas },
    });

    return {
      ok: true as const,
      guardada: {
        plica: participante.plica,
        nombre: participante.nombre,
        manga,
        ...resumirPlica(capturas.map((c) => Number(c.longitudCm))),
      },
    };
  },
};

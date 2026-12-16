import { createAuditEntry, getCatches, getParticipanteById } from "$lib/db";
import { puedeAnotar, puedeFinalizar } from "$lib/plica-pescador";
import { finalizarPlica, plicaFinalizada } from "$lib/queries/aceptaciones";
import { contextoPescador } from "$lib/server/contexto-pescador";
import { fail, redirect } from "@sveltejs/kit";

/** Plica de río del pescador al que controla en esta manga. */
export const load = async ({ locals, params }) => {
  const ctx = await contextoPescador(locals.session);
  if (!ctx) throw redirect(302, "/login");
  const { competitionId, competition, mangas, estado } = ctx;

  const manga = Number(params.manga);
  const permiso = puedeAnotar(manga, mangas, estado);
  if (!permiso.ok) return { manga, motivo: permiso.motivo, plica: null };

  const [controlado, capturas, finalizada] = await Promise.all([
    getParticipanteById(competitionId, permiso.controladoId),
    getCatches(competitionId, { pescadorId: permiso.controladoId, manga }),
    plicaFinalizada(competitionId, permiso.controladoId, manga),
  ]);

  return {
    manga,
    motivo: null,
    plica: {
      competitionId,
      tramo: permiso.tramo,
      finalizada,
      tallaMinima: Number(competition.minimaLongitud),
      pescador: {
        id: permiso.controladoId,
        nombre: controlado ? `${controlado.nombre} ${controlado.apellidos ?? ""}`.trim() : permiso.controladoNombre,
        plica: controlado?.plica ?? "",
      },
      // Las ya enviadas (también desde otro móvil), de la más reciente a la más antigua.
      enviadas: capturas
        .map((c) => ({
          id: c.id,
          longitudCm: Number(c.longitudCm),
          valida: c.valida,
          hora: c.hora ? c.hora.slice(0, 5) : null,
        }))
        .sort((a, b) => (b.hora ?? "").localeCompare(a.hora ?? "")),
    },
  };
};

export const actions = {
  /** El controlador da por terminada la plica: ya no admite más capturas. */
  finalizar: async ({ locals, params, request }) => {
    const ctx = await contextoPescador(locals.session);
    if (!ctx) throw redirect(302, "/login");
    const { session, competitionId, mangas, estado } = ctx;

    const manga = Number(params.manga);
    const permiso = puedeAnotar(manga, mangas, estado);
    if (!permiso.ok) return fail(400, { error: permiso.motivo });

    const datos = await request.formData();
    const finalizada = await plicaFinalizada(competitionId, permiso.controladoId, manga);
    const fin = puedeFinalizar(finalizada, Number(datos.get("pendientes") ?? 0));
    if (!fin.ok) return fail(400, { error: fin.motivo });

    await finalizarPlica(competitionId, permiso.controladoId, manga, session.sub);
    await createAuditEntry({
      competitionId,
      userId: null,
      accion: "FINALIZAR_PLICA",
      tabla: "plica_finalizaciones",
      registroId: null,
      datosAnteriores: null,
      datosNuevos: { controladorId: session.sub, pescadorId: permiso.controladoId, manga },
    });
    return { finalizada: true };
  },
};

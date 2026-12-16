import {
  createAuditEntry,
  createCatch,
  deleteCatch,
  getCatches,
  getParticipanteById,
  getParticipantes,
  updateCatch,
} from "$lib/db";
import {
  leerPlicaEditada,
  listaMangas,
  mangaElegida,
  pescadoresDeLaManga,
  planificarEdicionPlica,
  plicasDeManga,
  resumenManga,
} from "$lib/plicas-manga";
import { listLotes } from "$lib/queries/lotes";
import { listAceptaciones, listFinalizaciones } from "$lib/queries/aceptaciones";
import { estadoAceptacion } from "$lib/plica-pescador";
import { getCompetitionById, guardarEstadoMangas } from "$lib/queries/competitions";
import { estadoManga, mangaQueSePuedeCerrar, siguientePublicacion } from "$lib/publicacion-mangas";
import { error, fail, redirect } from "@sveltejs/kit";

/** Solo los admins de la competición (comprobado en hooks) y el superadmin. */
function exigirAdmin(locals: App.Locals) {
  const session = locals.session;
  if (!session) throw redirect(302, "/login");
  if (session.rol !== "admin" && session.rol !== "super_admin") {
    throw error(403, "Permisos insuficientes");
  }
  return session;
}

/** Plicas de todos los pescadores, una pestaña por manga. */
export const load = async ({ params, locals, url, parent }) => {
  exigirAdmin(locals);
  const { competition } = await parent();
  const [participantes, capturas, lotes, aceptaciones, finalizaciones] = await Promise.all([
    getParticipantes(params.competitionId),
    getCatches(params.competitionId),
    listLotes(params.competitionId),
    listAceptaciones(params.competitionId),
    listFinalizaciones(params.competitionId),
  ]);

  // En cada manga solo salen los que pescan en ella según su lote.
  const tallaMinima = Number(competition.minimaLongitud);
  const filasDe = (manga: number) =>
    plicasDeManga(pescadoresDeLaManga(participantes, lotes, capturas, manga), capturas, manga, tallaMinima);
  const estado = {
    total: Math.max(1, competition.totalMangas),
    visibles: competition.mangasVisibles,
    cerradas: competition.mangasCerradas,
  };
  const mangas = listaMangas(competition.totalMangas).map((manga) => ({
    manga,
    estado: estadoManga(manga, estado),
    ...resumenManga(filasDe(manga)),
  }));
  const manga = mangaElegida(url.searchParams.get("manga"), competition.totalMangas);
  const sinLote = participantes.filter((p) => !p.loteId || !lotes.some((l) => l.id === p.loteId)).length;

  return {
    mangas,
    manga,
    tallaMinima,
    sinLote,
    // Si el pescador ha aceptado la plica que le hizo su controlador.
    filas: filasDe(manga).map((f) => ({
      ...f,
      finalizada: finalizaciones.some((x) => x.pescadorId === f.pescador.id && x.manga === manga),
      aceptacion: estadoAceptacion(
        aceptaciones.find((a) => a.pescadorId === f.pescador.id && a.manga === manga)?.huella,
        f.capturas
      ),
    })),
    publicacion: {
      ...estado,
      enCurso: competition.estado === "en_curso",
      cerrable: mangaQueSePuedeCerrar(estado),
      siguiente: siguientePublicacion(estado),
    },
  };
};

async function estadoDe(competitionId: string) {
  const competition = await getCompetitionById(competitionId);
  if (!competition) throw error(404, "Competición no encontrada");
  return {
    enCurso: competition.estado === "en_curso",
    total: Math.max(1, competition.totalMangas),
    visibles: competition.mangasVisibles,
    cerradas: competition.mangasCerradas,
  };
}

export const actions = {
  /** Publica a los pescadores el siguiente bloque de mangas (si las anteriores están cerradas). */
  publicar: async ({ params, locals }) => {
    const session = exigirAdmin(locals);
    const estado = await estadoDe(params.competitionId);
    if (!estado.enCurso) return fail(400, { error: "Comienza la competición (en el Dashboard) para publicar mangas" });
    const siguiente = siguientePublicacion(estado);
    if ("motivo" in siguiente) return fail(400, { error: siguiente.motivo });
    await guardarEstadoMangas(params.competitionId, { mangasVisibles: siguiente.hasta, mangasCerradas: estado.cerradas });
    await createAuditEntry({
      competitionId: params.competitionId,
      userId: session.sub,
      accion: "PUBLICAR_MANGAS",
      tabla: "competitions",
      registroId: params.competitionId,
      datosAnteriores: { mangasVisibles: estado.visibles },
      datosNuevos: { mangasVisibles: siguiente.hasta },
    });
    return { publicadas: siguiente };
  },

  /** Cierra la siguiente manga publicada: sus plicas quedan confirmadas. */
  cerrar: async ({ params, locals }) => {
    const session = exigirAdmin(locals);
    const estado = await estadoDe(params.competitionId);
    const manga = mangaQueSePuedeCerrar(estado);
    if (manga === null) return fail(400, { error: "No hay ninguna manga publicada sin cerrar" });
    await guardarEstadoMangas(params.competitionId, { mangasVisibles: estado.visibles, mangasCerradas: manga });
    await createAuditEntry({
      competitionId: params.competitionId,
      userId: session.sub,
      accion: "CERRAR_MANGA",
      tabla: "competitions",
      registroId: params.competitionId,
      datosAnteriores: { mangasCerradas: estado.cerradas },
      datosNuevos: { mangasCerradas: manga },
    });
    return { cerrada: manga };
  },

  /** Guarda la plica de un pescador en una manga tal como queda en el modal. */
  editar: async ({ request, params, locals }) => {
    const session = exigirAdmin(locals);
    const form = await request.formData();
    const pescadorId = String(form.get("pescadorId") ?? "");
    const manga = Number(form.get("manga"));

    const pescador = pescadorId ? await getParticipanteById(params.competitionId, pescadorId) : null;
    if (!pescador) return fail(404, { errorEdicion: "Pescador no encontrado" });
    if (!Number.isInteger(manga) || manga < 1) return fail(400, { errorEdicion: "Manga no válida" });

    const leida = leerPlicaEditada(String(form.get("capturas") ?? "[]"));
    if (!leida.ok) return fail(400, { errorEdicion: leida.error });

    const guardadas = await getCatches(params.competitionId, { pescadorId, manga });
    const plan = planificarEdicionPlica(guardadas, leida.capturas);
    const tramo = guardadas[0]?.tramo || pescador.tramo;
    const rio = guardadas[0]?.rio || pescador.rio;

    for (const id of plan.borrar) await deleteCatch(params.competitionId, id);
    for (const c of plan.actualizar) {
      await updateCatch(params.competitionId, c.id, {
        longitudCm: c.longitudCm,
        valida: c.valida,
        ...(c.hora ? { hora: c.hora } : {}),
      });
    }
    for (const c of plan.crear) {
      await createCatch(params.competitionId, {
        pescadorId,
        sessionId: null,
        manga,
        tramo,
        rio,
        longitudCm: c.longitudCm,
        valida: c.valida,
        hora: c.hora,
        observaciones: "Añadida al revisar la plica",
        juezId: session.sub,
      });
    }

    if (plan.borrar.length + plan.actualizar.length + plan.crear.length > 0) {
      await createAuditEntry({
        competitionId: params.competitionId,
        userId: session.sub,
        accion: "EDIT_PLICA",
        tabla: "catch_records",
        registroId: pescadorId,
        datosAnteriores: { manga, capturas: guardadas },
        datosNuevos: { manga, ...plan },
      });
    }
    return { editada: pescador.nombre };
  },
};

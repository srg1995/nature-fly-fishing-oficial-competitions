import { createAuditEntry, getBestFish, getDashboardStats, getPescadorStats, getRecentCatches } from "$lib/db";
import { bloqueoTransicion, transicionesDesde, type ContextoCompeticion } from "$lib/estado-competicion";
import { getCompetitionById, updateCompetition } from "$lib/queries/competitions";
import { listLotes, listPescadoresConLote } from "$lib/queries/lotes";
import type { Competition, EstadoCompeticion } from "@/types";
import { error, fail, redirect } from "@sveltejs/kit";

async function contexto(competition: Competition): Promise<ContextoCompeticion> {
  const [lotes, pescadores] = await Promise.all([
    listLotes(competition.id),
    listPescadoresConLote(competition.id),
  ]);
  const ids = new Set(lotes.map((l) => l.id));
  return {
    participantes: pescadores.length,
    lotes: lotes.length,
    sinLote: pescadores.filter((p) => !p.loteId || !ids.has(p.loteId)).length,
    totalMangas: Math.max(1, competition.totalMangas),
    mangasCerradas: competition.mangasCerradas,
  };
}

export const load = async ({ params, locals, parent }) => {
  const { competition } = await parent();
  const esAdmin = locals.session?.rol === "admin" || locals.session?.rol === "super_admin";
  const [stats, topPescadores, recentCatches, bestFish, ctx] = await Promise.all([
    getDashboardStats(params.competitionId),
    getPescadorStats(params.competitionId),
    getRecentCatches(params.competitionId, 12),
    getBestFish(params.competitionId, 8),
    esAdmin ? contexto(competition) : Promise.resolve(null),
  ]);

  return {
    stats,
    topPescadores: topPescadores.slice(0, 10),
    recentCatches,
    bestFish,
    ciclo: ctx
      ? {
          estado: competition.estado,
          transiciones: transicionesDesde(competition.estado).map((t) => ({
            ...t,
            bloqueo: bloqueoTransicion(competition.estado, t.a, ctx),
          })),
        }
      : null,
  };
};

export const actions = {
  /** Cambia el estado de la competición (comenzar, finalizar…), si se cumplen los requisitos. */
  estado: async ({ request, params, locals }) => {
    const session = locals.session;
    if (!session) throw redirect(302, "/login");
    if (session.rol !== "admin" && session.rol !== "super_admin") throw error(403, "Permisos insuficientes");

    const destino = String((await request.formData()).get("estado") ?? "") as EstadoCompeticion;
    const competition = await getCompetitionById(params.competitionId);
    if (!competition) throw error(404, "Competición no encontrada");
    if (destino === "archivada" && session.rol !== "super_admin") {
      return fail(403, { errorEstado: "Solo el superadmin archiva competiciones" });
    }

    const bloqueo = bloqueoTransicion(competition.estado, destino, await contexto(competition));
    if (bloqueo) return fail(400, { errorEstado: bloqueo });

    await updateCompetition(competition.id, { estado: destino });
    await createAuditEntry({
      competitionId: competition.id,
      userId: session.sub,
      accion: "CAMBIAR_ESTADO",
      tabla: "competitions",
      registroId: competition.id,
      datosAnteriores: { estado: competition.estado },
      datosNuevos: { estado: destino },
    });
    return { estadoNuevo: destino };
  },
};

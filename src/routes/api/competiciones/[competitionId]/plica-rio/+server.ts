import { HttpError, requireCompetitionRole, toJsonResponse } from "$lib/auth-competition";
import { createAuditEntry, createCatchesFromRio, getParticipantes } from "$lib/db";
import { sincronizarPlicaRioSchema } from "$lib/plica-rio";
import type { RequestHandler } from "./$types";

/**
 * Recibe las capturas apuntadas en la plica digital del río.
 * Responde con los `uid` aceptados para que el móvil los marque como enviados;
 * reenviar los mismos `uid` no duplica nada.
 */
export const POST: RequestHandler = async ({ params, request, locals }) => {
  const { competitionId } = params;
  try {
    const { session, competition } = await requireCompetitionRole(
      locals.session,
      competitionId,
      "admin",
      "organizador",
      "juez"
    );

    const parsed = sincronizarPlicaRioSchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) throw new HttpError(400, "Datos inválidos");
    const { capturas } = parsed.data;

    const mangaFuera = capturas.find((c) => c.manga > competition.totalMangas);
    if (mangaFuera) {
      throw new HttpError(400, `La manga debe estar entre 1 y ${competition.totalMangas}`);
    }
    const idsCompeticion = new Set((await getParticipantes(competitionId)).map((p) => p.id));
    if (capturas.some((c) => !idsCompeticion.has(c.pescadorId))) {
      throw new HttpError(400, "Hay capturas de pescadores que no están en esta competición");
    }

    const nuevas = await createCatchesFromRio(competitionId, capturas, session.sub);
    if (nuevas > 0) {
      await createAuditEntry({
        competitionId,
        userId: session.sub,
        accion: "SYNC_PLICA_RIO",
        tabla: "catch_records",
        registroId: null,
        datosAnteriores: null,
        datosNuevos: { recibidas: capturas.length, nuevas },
      });
    }

    return Response.json({ data: { sincronizadas: capturas.map((c) => c.uid), nuevas } });
  } catch (error) {
    return toJsonResponse(error);
  }
};

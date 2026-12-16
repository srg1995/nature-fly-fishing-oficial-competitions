import { createAuditEntry, createCatchesFromRio } from "$lib/db";
import { capturasAjenas, puedeAnotar } from "$lib/plica-pescador";
import { sincronizarPlicaRioSchema } from "$lib/plica-rio";
import { plicaFinalizada } from "$lib/queries/aceptaciones";
import { contextoPescador } from "$lib/server/contexto-pescador";
import type { RequestHandler } from "./$types";

const error = (status: number, mensaje: string) => Response.json({ error: mensaje }, { status });

/**
 * Recibe las capturas que el pescador apunta como controlador. Solo acepta las
 * del pescador al que controla en esta manga, mientras la manga esté abierta.
 * Reenviar los mismos `uid` no duplica nada.
 */
export const POST: RequestHandler = async ({ locals, params, request }) => {
  const ctx = await contextoPescador(locals.session);
  if (!ctx) return error(401, "No autenticado");
  const { session, competitionId, mangas, estado } = ctx;

  const manga = Number(params.manga);
  const permiso = puedeAnotar(manga, mangas, estado);
  if (!permiso.ok) return error(409, permiso.motivo);
  if (await plicaFinalizada(competitionId, permiso.controladoId, manga)) {
    return error(409, "La plica ya está finalizada: si falta algo, avisa a la organización");
  }

  const parsed = sincronizarPlicaRioSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return error(400, "Datos inválidos");
  const { capturas } = parsed.data;
  if (capturasAjenas(capturas, permiso.controladoId, manga)) {
    return error(403, "Solo puedes apuntar capturas del pescador que controlas en esta manga");
  }

  const nuevas = await createCatchesFromRio(competitionId, capturas, null, permiso.tramo || null);
  if (nuevas > 0) {
    await createAuditEntry({
      competitionId,
      userId: null,
      accion: "SYNC_PLICA_PESCADOR",
      tabla: "catch_records",
      registroId: null,
      datosAnteriores: null,
      datosNuevos: { controladorId: session.sub, pescadorId: permiso.controladoId, manga, recibidas: capturas.length, nuevas },
    });
  }
  return Response.json({ data: { sincronizadas: capturas.map((c) => c.uid), nuevas } });
};

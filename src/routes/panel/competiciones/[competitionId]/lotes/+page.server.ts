import { createAuditEntry } from "$lib/db";
import { avisosDeAsignacion, leerLote, problemasDeLotes } from "$lib/lotes";
import { leerLotesDeExcel } from "$lib/lotes-excel";
import { getCompetitionById } from "$lib/queries/competitions";
import {
  actualizarLote,
  asignarLote,
  borrarLote,
  crearLote,
  listLotes,
  listPescadoresConLote,
} from "$lib/queries/lotes";
import { error, fail, redirect } from "@sveltejs/kit";

function exigirAdmin(locals: App.Locals) {
  const session = locals.session;
  if (!session) throw redirect(302, "/login");
  if (session.rol !== "admin" && session.rol !== "super_admin") {
    throw error(403, "Permisos insuficientes");
  }
  return session;
}

export const load = async ({ params, locals, parent }) => {
  exigirAdmin(locals);
  const { competition } = await parent();
  const [lotes, pescadores] = await Promise.all([
    listLotes(params.competitionId),
    listPescadoresConLote(params.competitionId),
  ]);
  const idsLote = new Set(lotes.map((l) => l.id));
  const sinLote = pescadores.filter((p) => !p.loteId || !idsLote.has(p.loteId)).length;
  return {
    totalMangas: Math.max(1, competition.totalMangas),
    lotes: lotes.map((l) => ({ ...l, pescadorId: pescadores.find((p) => p.loteId === l.id)?.id ?? "" })),
    pescadores,
    problemas: [...avisosDeAsignacion(lotes.length, pescadores.length, sinLote), ...problemasDeLotes(lotes)],
  };
};

export const actions = {
  /** Crea un lote o, si llega su id, lo actualiza. */
  guardar: async ({ request, params, locals }) => {
    const session = exigirAdmin(locals);
    const competition = await getCompetitionById(params.competitionId);
    if (!competition) throw error(404, "Competición no encontrada");
    const form = await request.formData();
    const id = String(form.get("id") ?? "");

    let datos: unknown;
    try {
      datos = JSON.parse(String(form.get("lote") ?? ""));
    } catch {
      return fail(400, { errorLote: "Datos del lote no válidos" });
    }
    const leido = leerLote(datos, Math.max(1, competition.totalMangas));
    if (!leido.ok) return fail(400, { errorLote: leido.error });

    const existentes = await listLotes(params.competitionId);
    if (existentes.some((l) => l.numero === leido.lote.numero && l.id !== id)) {
      return fail(400, { errorLote: `Ya hay un lote ${leido.lote.numero}` });
    }

    if (!id) {
      const totalPescadores = (await listPescadoresConLote(params.competitionId)).length;
      if (existentes.length >= totalPescadores) {
        return fail(400, {
          errorLote: `Ya hay un lote por participante (${totalPescadores}). Da de alta más pescadores para crear más lotes.`,
        });
      }
    }

    if (id) {
      const ok = await actualizarLote(params.competitionId, id, leido.lote.numero, leido.lote.mangas);
      if (!ok) return fail(404, { errorLote: "Lote no encontrado" });
    } else {
      await crearLote(params.competitionId, leido.lote.numero, leido.lote.mangas);
    }
    await createAuditEntry({
      competitionId: params.competitionId,
      userId: session.sub,
      accion: id ? "UPDATE_LOTE" : "CREATE_LOTE",
      tabla: "lotes",
      registroId: id || null,
      datosAnteriores: (existentes.find((l) => l.id === id) as unknown as Record<string, unknown>) ?? null,
      datosNuevos: leido.lote as unknown as Record<string, unknown>,
    });
    return { guardado: leido.lote.numero };
  },

  /** El pescador de un lote: uno por lote y un lote por pescador. */
  asignar: async ({ request, params, locals }) => {
    const session = exigirAdmin(locals);
    const form = await request.formData();
    const loteId = String(form.get("loteId") ?? "");
    const pescadorId = String(form.get("pescadorId") ?? "") || null;

    const lote = (await listLotes(params.competitionId)).find((l) => l.id === loteId);
    if (!lote) return fail(404, { error: "Lote no encontrado" });
    const pescadores = await listPescadoresConLote(params.competitionId);
    const pescador = pescadorId ? pescadores.find((p) => p.id === pescadorId) : null;
    if (pescadorId && !pescador) return fail(404, { error: "Pescador no encontrado" });

    await asignarLote(params.competitionId, loteId, pescadorId);
    await createAuditEntry({
      competitionId: params.competitionId,
      userId: session.sub,
      accion: "ASIGNAR_LOTE",
      tabla: "participantes",
      registroId: pescadorId,
      datosAnteriores: { lote: lote.numero, pescadorId: pescadores.find((p) => p.loteId === loteId)?.id ?? null },
      datosNuevos: { lote: lote.numero, pescadorId },
    });
    return { asignado: lote.numero, pescador: pescador?.nombre ?? null };
  },

  /** Sube todos los lotes de golpe: crea los nuevos y actualiza los que ya existen por número. */
  importar: async ({ request, params, locals }) => {
    const session = exigirAdmin(locals);
    const competition = await getCompetitionById(params.competitionId);
    if (!competition) throw error(404, "Competición no encontrada");
    const file = (await request.formData()).get("file");
    if (!(file instanceof File) || file.size === 0) {
      return fail(400, { errorImportar: "Selecciona un archivo Excel" });
    }

    const { lotes: leidos, errores } = leerLotesDeExcel(await file.arrayBuffer(), Math.max(1, competition.totalMangas));
    const existentes = await listLotes(params.competitionId);
    const totalPescadores = (await listPescadoresConLote(params.competitionId)).length;
    const nuevos = leidos.filter((l) => !existentes.some((e) => e.numero === l.numero));
    if (existentes.length + nuevos.length > totalPescadores) {
      return fail(400, {
        errorImportar: `Quedarían ${existentes.length + nuevos.length} lotes y hay ${totalPescadores} participantes: tiene que haber uno por participante.`,
        erroresImportar: errores,
      });
    }

    for (const lote of leidos) {
      const existente = existentes.find((e) => e.numero === lote.numero);
      if (existente) await actualizarLote(params.competitionId, existente.id, lote.numero, lote.mangas);
      else await crearLote(params.competitionId, lote.numero, lote.mangas);
    }
    if (leidos.length > 0) {
      await createAuditEntry({
        competitionId: params.competitionId,
        userId: session.sub,
        accion: "IMPORT_LOTES",
        tabla: "lotes",
        registroId: null,
        datosAnteriores: { lotes: existentes } as unknown as Record<string, unknown>,
        datosNuevos: { lotes: leidos } as unknown as Record<string, unknown>,
      });
    }
    return { importados: leidos.length, erroresImportar: errores };
  },

  borrar: async ({ request, params, locals }) => {
    const session = exigirAdmin(locals);
    const id = String((await request.formData()).get("id") ?? "");
    const lote = (await listLotes(params.competitionId)).find((l) => l.id === id);
    if (!lote) return fail(404, { error: "Lote no encontrado" });
    await borrarLote(params.competitionId, id);
    await createAuditEntry({
      competitionId: params.competitionId,
      userId: session.sub,
      accion: "DELETE_LOTE",
      tabla: "lotes",
      registroId: id,
      datosAnteriores: lote as unknown as Record<string, unknown>,
      datosNuevos: null,
    });
    return { borrado: lote.numero };
  },
};

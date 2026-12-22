import { plantillaLotes } from "$lib/lotes-excel";
import { listPescadoresConLote } from "$lib/queries/lotes";
import { getCompetitionById } from "$lib/queries/competitions";
import { error } from "@sveltejs/kit";

/** Plantilla de lotes en Excel: una fila por participante y una columna por manga. */
export const GET = async ({ params, locals }) => {
  const session = locals.session;
  if (!session || (session.rol !== "admin" && session.rol !== "super_admin")) {
    throw error(403, "Permisos insuficientes");
  }
  const competition = await getCompetitionById(params.competitionId);
  if (!competition) throw error(404, "Competición no encontrada");
  const pescadores = await listPescadoresConLote(params.competitionId);

  const buffer = plantillaLotes(pescadores.length, Math.max(1, competition.totalMangas));
  return new Response(new Uint8Array(buffer), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="lotes-${competition.slug}.xlsx"`,
    },
  });
};

import { plantillaParticipantes } from "$lib/excel";
import { getCompetitionById } from "$lib/queries/competitions";
import { error } from "@sveltejs/kit";

/** Plantilla de Excel para importar participantes (con Provincia o Comunidad según el nivel). */
export const GET = async ({ locals, params }) => {
  const session = locals.session;
  if (!session || (session.rol !== "admin" && session.rol !== "super_admin")) {
    throw error(403, "Permisos insuficientes");
  }
  const competition = await getCompetitionById(params.competitionId);
  if (!competition) throw error(404, "Competición no encontrada");
  return new Response(new Uint8Array(plantillaParticipantes(competition.nivel)), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": 'attachment; filename="plantilla-participantes.xlsx"',
    },
  });
};

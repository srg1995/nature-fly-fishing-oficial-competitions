import { getParticipantes } from "$lib/db";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = async ({ params }) => {
  const participantes = await getParticipantes(params.competitionId);
  return {
    participantes: participantes.map((p) => ({
      id: p.id,
      nombre: p.nombre,
      plica: p.plica,
      club: p.club,
      tramo: p.tramo,
      rio: p.rio,
    })),
  };
};

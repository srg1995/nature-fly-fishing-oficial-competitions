import { getCatches, getParticipantes } from "$lib/db";
import { clasificacionDetallada, type FilaClasificacion } from "$lib/clasificacion-detalle";
import { getCompetitionById } from "$lib/queries/competitions";
import { listLotes } from "$lib/queries/lotes";

/** Clasificación de la competición con el detalle de cada manga y tramo. */
export async function cargarClasificacionDetallada(competitionId: string): Promise<FilaClasificacion[]> {
  const [competition, participantes, capturas, lotes] = await Promise.all([
    getCompetitionById(competitionId),
    getParticipantes(competitionId),
    getCatches(competitionId),
    listLotes(competitionId),
  ]);
  return clasificacionDetallada(participantes, capturas, lotes, Number(competition?.minimaLongitud ?? 19));
}

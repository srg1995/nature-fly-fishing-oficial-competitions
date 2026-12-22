import { clasificacionPorComunidad } from "$lib/clasificacion-detalle";
import { cargarClasificacionDetallada } from "$lib/server/clasificacion";
import { MAX_TITULARES, usaTitulares } from "$lib/territorio";

export const load = async ({ params, parent }) => {
  const [filas, { competition }] = await Promise.all([cargarClasificacionDetallada(params.competitionId), parent()]);
  // En las nacionales, además, la clasificación por comunidad con sus titulares.
  const porComunidad = usaTitulares(competition.nivel) ? clasificacionPorComunidad(filas, MAX_TITULARES) : null;
  return { filas, porComunidad, competitionId: params.competitionId };
};

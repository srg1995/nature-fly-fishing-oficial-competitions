import { misMangas } from "$lib/publicacion-mangas";
import { getCompetitionById } from "$lib/queries/competitions";
import { listLotes, listPescadoresConLote } from "$lib/queries/lotes";

/**
 * Competición y mangas del pescador con sesión iniciada (o null si la sesión
 * no es de pescador o la competición ya no existe).
 */
export async function contextoPescador(session: App.Locals["session"]) {
  if (!session || session.rol !== "pescador" || !session.competitionId) return null;
  const competitionId = session.competitionId;
  const [competition, lotes, pescadores] = await Promise.all([
    getCompetitionById(competitionId),
    listLotes(competitionId),
    listPescadoresConLote(competitionId),
  ]);
  if (!competition) return null;

  const mangas = misMangas(session.sub, pescadores, lotes, {
    total: Math.max(1, competition.totalMangas),
    visibles: competition.mangasVisibles,
    cerradas: competition.mangasCerradas,
  });
  return {
    session,
    competitionId,
    competition,
    mangas,
    estado: { enCurso: competition.estado === "en_curso", cerradas: competition.mangasCerradas },
  };
}

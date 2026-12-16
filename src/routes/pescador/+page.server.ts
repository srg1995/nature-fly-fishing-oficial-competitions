import { getParticipanteById } from "$lib/db";
import { getCompetitionById } from "$lib/queries/competitions";
import { redirect } from "@sveltejs/kit";

export const load = async ({ locals }) => {
  const session = locals.session;
  if (!session || session.rol !== "pescador" || !session.competitionId) {
    throw redirect(302, "/login");
  }

  const [competition, participante] = await Promise.all([
    getCompetitionById(session.competitionId),
    getParticipanteById(session.competitionId, session.sub),
  ]);
  if (!competition || !participante) throw redirect(302, "/logout");

  return {
    usuario: session.email,
    competicion: {
      nombre: competition.nombre,
      edicion: competition.edicion,
      lugar: competition.lugar,
      fechaInicio: competition.fechaInicio,
      fechaFin: competition.fechaFin,
      totalMangas: competition.totalMangas,
    },
    pescador: {
      nombre: participante.nombre,
      plica: participante.plica,
      club: participante.club,
    },
  };
};

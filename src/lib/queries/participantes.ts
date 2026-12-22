import { sql } from "@vercel/postgres";
import type { AltaParticipante } from "../validations";

/**
 * Sustituye los datos de alta de un participante (los que se editan en la
 * tabla de Participantes). No toca su nº de inscripción, usuario ni contraseña.
 * Devuelve false si no existe en la competición.
 */
export async function actualizarDatosParticipante(
  competitionId: string,
  id: string,
  datos: AltaParticipante
): Promise<boolean> {
  const { rowCount } = await sql`
    UPDATE participantes
    SET
      nombre = ${datos.nombre},
      apellidos = ${datos.apellidos},
      dni = ${datos.dni},
      numero_licencia = ${datos.numeroLicencia},
      numero_federativa = ${datos.numeroFederativa},
      fecha_nacimiento = ${datos.fechaNacimiento},
      provincia_id = ${datos.provinciaId},
      comunidad_autonoma_id = ${datos.comunidadAutonomaId},
      alta_competicion = ${datos.altaCompeticion},
      titular = ${datos.titular},
      updated_at = NOW()
    WHERE id = ${id} AND competition_id = ${competitionId}
  `;
  return (rowCount ?? 0) > 0;
}

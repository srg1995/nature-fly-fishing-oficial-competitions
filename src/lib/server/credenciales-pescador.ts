import { createAuditEntry } from "$lib/db";
import { asignarUsuarios, generarPassword } from "$lib/credenciales";
import { guardarCredenciales, listUsuariosOcupados } from "$lib/queries/acceso";
import bcrypt from "bcryptjs";

/** Coste de bcrypt para las contraseñas de pescador: se generan decenas de golpe. */
const COSTE_HASH_PESCADOR = 8;

export interface PescadorSinPassword {
  id: string;
  /** Nombre completo. */
  nombre: string;
  plica: string;
  /** Usuario que ya tenga (se conserva) o null para generarle uno. */
  usuario: string | null;
}

/**
 * Da usuario (si no lo tiene) y contraseña nueva a cada pescador y los guarda
 * (cifrada para el login y en claro para que el admin la vea en la tabla).
 * Devuelve el usuario asignado a cada uno.
 */
export async function emitirCredenciales(opciones: {
  competitionId: string;
  userId: string;
  pescadores: PescadorSinPassword[];
}): Promise<Array<{ id: string; usuario: string }>> {
  const { competitionId, userId, pescadores } = opciones;
  if (pescadores.length === 0) return [];

  const asignados = asignarUsuarios(pescadores, await listUsuariosOcupados());
  const guardar: Array<{ id: string; usuario: string; password: string; passwordHash: string }> = [];
  for (const a of asignados) {
    const password = generarPassword();
    guardar.push({
      id: a.id,
      usuario: a.usuario,
      password,
      passwordHash: await bcrypt.hash(password, COSTE_HASH_PESCADOR),
    });
  }

  await guardarCredenciales(competitionId, guardar);
  await createAuditEntry({
    competitionId,
    userId,
    accion: "GENERAR_CREDENCIALES",
    tabla: "participantes",
    registroId: null,
    datosAnteriores: null,
    datosNuevos: { participantes: guardar.map((g) => g.id) },
  });
  return guardar.map(({ id, usuario }) => ({ id, usuario }));
}

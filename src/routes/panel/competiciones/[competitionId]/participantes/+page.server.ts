import { createAuditEntry, createParticipante, deleteParticipante, getParticipanteById, getParticipantes } from "$lib/db";
import { parseParticipantesFromExcel } from "$lib/excel";
import { buscarProvinciaId, siguienteNumeroInscripcion } from "$lib/participante";
import { listComunidadesAutonomas, listProvincias } from "$lib/queries/competitions";
import { emitirCredenciales, type PescadorSinPassword } from "$lib/server/credenciales-pescador";
import { altaParticipanteSchema, type AltaParticipante } from "$lib/validations";
import { fail, redirect } from "@sveltejs/kit";

export const load = async ({ params, locals }) => {
  const [participantes, provincias, comunidades] = await Promise.all([
    getParticipantes(params.competitionId),
    listProvincias(),
    listComunidadesAutonomas(),
  ]);
  return { participantes, provincias, comunidades, rol: locals.session?.rol ?? null };
};

/** Solo el superadmin y los admins de la competición (comprobado en hooks) gestionan participantes. */
function puedeGestionar(rol: string): boolean {
  return ["admin", "organizador", "super_admin"].includes(rol);
}

/**
 * Da de alta a un participante con el siguiente nº de inscripción.
 * Devuelve un mensaje de error si su DNI ya está en la competición.
 */
async function darDeAlta(
  competitionId: string,
  datos: AltaParticipante,
  usados: { dnis: Set<string>; numeros: string[] }
): Promise<{ error: string } | { pescador: PescadorSinPassword }> {
  if (usados.dnis.has(datos.dni)) return { error: `El DNI ${datos.dni} ya está inscrito en esta competición` };

  const plica = siguienteNumeroInscripcion(usados.numeros);
  const creado = await createParticipante(competitionId, {
    ...datos,
    plica,
    club: "",
    turno: "A",
    tramo: "",
    rio: "",
  });
  usados.dnis.add(datos.dni);
  usados.numeros.push(plica);
  return {
    pescador: { id: creado.id, nombre: `${datos.nombre} ${datos.apellidos}`.trim(), plica, usuario: null },
  };
}

async function usadosEn(competitionId: string) {
  const existentes = await getParticipantes(competitionId);
  return {
    dnis: new Set(existentes.map((p) => p.dni).filter((d): d is string => !!d)),
    numeros: existentes.map((p) => p.plica),
  };
}

export const actions = {
  create: async ({ request, params, locals }) => {
    if (!locals.session) throw redirect(302, "/login");
    if (!puedeGestionar(locals.session.rol)) {
      return fail(403, { error: "Permisos insuficientes" });
    }

    const form = await request.formData();
    const parsed = altaParticipanteSchema.safeParse({
      nombre: String(form.get("nombre") ?? ""),
      apellidos: String(form.get("apellidos") ?? ""),
      dni: String(form.get("dni") ?? ""),
      numeroLicencia: String(form.get("numeroLicencia") ?? ""),
      numeroFederativa: String(form.get("numeroFederativa") ?? ""),
      fechaNacimiento: String(form.get("fechaNacimiento") ?? ""),
      provinciaId: form.get("provinciaId") ? Number(form.get("provinciaId")) : null,
    });

    if (!parsed.success) {
      return fail(400, { error: parsed.error.issues[0]?.message ?? "Datos inválidos" });
    }

    const alta = await darDeAlta(params.competitionId, parsed.data, await usadosEn(params.competitionId));
    if ("error" in alta) return fail(400, { error: alta.error });
    // Nada más darlo de alta ya tiene usuario y contraseña para entrar.
    const [credencial] = await emitirCredenciales({
      competitionId: params.competitionId,
      userId: locals.session.sub,
      pescadores: [alta.pescador],
    });
    return { ok: true, altaDe: alta.pescador.nombre, usuario: credencial?.usuario ?? "" };
  },

  delete: async ({ request, params, locals }) => {
    if (!locals.session) throw redirect(302, "/login");
    if (!puedeGestionar(locals.session.rol)) {
      return fail(403, { error: "Permisos insuficientes" });
    }
    const id = String((await request.formData()).get("id") ?? "");
    const existing = await getParticipanteById(params.competitionId, id);
    if (!existing) return fail(404, { error: "Participante no encontrado" });

    await deleteParticipante(params.competitionId, id);
    await createAuditEntry({
      competitionId: params.competitionId,
      userId: locals.session.sub,
      accion: "DELETE_PARTICIPANTE",
      tabla: "participantes",
      registroId: id,
      datosAnteriores: existing as unknown as Record<string, unknown>,
      datosNuevos: null,
    });
    return { ok: true };
  },

  import: async ({ request, params, locals }) => {
    if (!locals.session) throw redirect(302, "/login");
    if (!puedeGestionar(locals.session.rol)) {
      return fail(403, { error: "Permisos insuficientes" });
    }
    const file = (await request.formData()).get("file");
    if (!(file instanceof File) || file.size === 0) {
      return fail(400, { error: "Selecciona un archivo Excel" });
    }

    const rows = parseParticipantesFromExcel(await file.arrayBuffer());
    const usados = await usadosEn(params.competitionId);
    const provincias = await listProvincias();
    const nuevos: PescadorSinPassword[] = [];
    const errors: string[] = [];
    for (let i = 0; i < rows.length; i++) {
      const { provincia, ...fila } = rows[i];
      const provinciaId = buscarProvinciaId(provincia, provincias);
      if (provinciaId === undefined) {
        errors.push(`Fila ${i + 2}: la provincia "${provincia}" no existe`);
        continue;
      }
      const parsed = altaParticipanteSchema.safeParse({ ...fila, provinciaId });
      if (!parsed.success) {
        errors.push(`Fila ${i + 2}: ${parsed.error.issues[0]?.message ?? "Datos inválidos"}`);
        continue;
      }
      try {
        const alta = await darDeAlta(params.competitionId, parsed.data, usados);
        if ("error" in alta) errors.push(`Fila ${i + 2}: ${alta.error}`);
        else nuevos.push(alta.pescador);
      } catch (err) {
        errors.push(`Fila ${i + 2}: ${err instanceof Error ? err.message : "Error desconocido"}`);
      }
    }
    await emitirCredenciales({
      competitionId: params.competitionId,
      userId: locals.session.sub,
      pescadores: nuevos,
    });
    return { ok: true, imported: nuevos.length, importErrors: errors };
  },
};

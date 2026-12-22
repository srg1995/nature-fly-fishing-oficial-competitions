import { createAuditEntry, createParticipante, deleteParticipante, getParticipanteById, getParticipantes } from "$lib/db";
import { parseParticipantesFromExcel } from "$lib/excel";
import { buscarComunidadId, buscarProvinciaId, siguienteNumeroInscripcion } from "$lib/participante";
import { getCompetitionById, listComunidadesAutonomas, listProvincias } from "$lib/queries/competitions";
import { actualizarDatosParticipante } from "$lib/queries/participantes";
import { emitirCredenciales, type PescadorSinPassword } from "$lib/server/credenciales-pescador";
import { campoTerritorio, errorTitular, territorioParaNivel, usaTitulares } from "$lib/territorio";
import { altaParticipanteSchema, type AltaParticipante } from "$lib/validations";
import { fail, redirect } from "@sveltejs/kit";

export const load = async ({ params, locals, parent }) => {
  const [participantes, provincias, comunidades, { competition }] = await Promise.all([
    getParticipantes(params.competitionId),
    listProvincias(),
    listComunidadesAutonomas(),
    parent(),
  ]);
  return { participantes, provincias, comunidades, nivel: competition.nivel, rol: locals.session?.rol ?? null };
};

/** Nivel de la competición: decide si se pide provincia o comunidad. */
async function nivelDe(competitionId: string) {
  const competition = await getCompetitionById(competitionId);
  if (!competition) throw redirect(302, "/panel");
  return competition.nivel;
}

/**
 * Deja en los datos de alta solo el territorio que corresponde al nivel
 * (provincia o comunidad) y comprueba los titulares (solo nacionales, máx. 4
 * por comunidad). Devuelve los datos limpios o el error.
 */
function conTerritorio(
  nivel: Parameters<typeof territorioParaNivel>[0],
  datos: AltaParticipante,
  existentes: Parameters<typeof errorTitular>[2] = [],
  id?: string
): { datos: AltaParticipante } | { error: string } {
  const t = territorioParaNivel(nivel, datos);
  if (!t.ok) return { error: t.error };
  const limpios = { ...datos, ...t.datos, titular: usaTitulares(nivel) && datos.titular };
  const error = errorTitular(nivel, { id, ...limpios }, existentes);
  return error ? { error } : { datos: limpios };
}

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

/** Datos de alta tal y como llegan del formulario (alta o edición en la tabla). */
function datosDelFormulario(form: FormData) {
  return {
    nombre: String(form.get("nombre") ?? ""),
    apellidos: String(form.get("apellidos") ?? ""),
    dni: String(form.get("dni") ?? ""),
    numeroLicencia: String(form.get("numeroLicencia") ?? ""),
    numeroFederativa: String(form.get("numeroFederativa") ?? ""),
    fechaNacimiento: String(form.get("fechaNacimiento") ?? ""),
    provinciaId: form.get("provinciaId") ? Number(form.get("provinciaId")) : null,
    comunidadAutonomaId: form.get("comunidadAutonomaId") ? Number(form.get("comunidadAutonomaId")) : null,
    altaCompeticion: form.get("altaCompeticion") === "on",
    titular: form.get("titular") === "on",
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
    const parsed = altaParticipanteSchema.safeParse(datosDelFormulario(form));

    if (!parsed.success) {
      return fail(400, { error: parsed.error.issues[0]?.message ?? "Datos inválidos" });
    }
    const territorio = conTerritorio(
      await nivelDe(params.competitionId),
      parsed.data,
      await getParticipantes(params.competitionId)
    );
    if ("error" in territorio) return fail(400, { error: territorio.error });

    const alta = await darDeAlta(params.competitionId, territorio.datos, await usadosEn(params.competitionId));
    if ("error" in alta) return fail(400, { error: alta.error });
    // Nada más darlo de alta ya tiene usuario y contraseña para entrar.
    const [credencial] = await emitirCredenciales({
      competitionId: params.competitionId,
      userId: locals.session.sub,
      pescadores: [alta.pescador],
    });
    return { ok: true, altaDe: alta.pescador.nombre, usuario: credencial?.usuario ?? "" };
  },

  /** Edición de un participante desde la tabla. */
  update: async ({ request, params, locals }) => {
    if (!locals.session) throw redirect(302, "/login");
    if (!puedeGestionar(locals.session.rol)) {
      return fail(403, { error: "Permisos insuficientes" });
    }

    const form = await request.formData();
    const id = String(form.get("id") ?? "");
    const parsed = altaParticipanteSchema.safeParse(datosDelFormulario(form));
    if (!parsed.success) {
      return fail(400, { error: parsed.error.issues[0]?.message ?? "Datos inválidos" });
    }
    const existentes = await getParticipantes(params.competitionId);
    const territorio = conTerritorio(await nivelDe(params.competitionId), parsed.data, existentes, id);
    if ("error" in territorio) return fail(400, { error: territorio.error });
    const datos = territorio.datos;

    const anterior = existentes.find((p) => p.id === id);
    if (!anterior) return fail(404, { error: "Participante no encontrado" });
    if (existentes.some((p) => p.id !== id && p.dni === datos.dni)) {
      return fail(400, { error: `El DNI ${datos.dni} ya está inscrito en esta competición` });
    }

    await actualizarDatosParticipante(params.competitionId, id, datos);
    await createAuditEntry({
      competitionId: params.competitionId,
      userId: locals.session.sub,
      accion: "UPDATE_PARTICIPANTE",
      tabla: "participantes",
      registroId: id,
      datosAnteriores: anterior as unknown as Record<string, unknown>,
      datosNuevos: datos,
    });
    return { ok: true, editadoDe: `${datos.nombre} ${datos.apellidos}`.trim() };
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
    const nivel = await nivelDe(params.competitionId);
    const porProvincia = campoTerritorio(nivel) === "provincia";
    const [provincias, comunidades] = await Promise.all([listProvincias(), listComunidadesAutonomas()]);
    const nuevos: PescadorSinPassword[] = [];
    const errors: string[] = [];
    // Para no pasar de 4 titulares por comunidad contando también los de este Excel.
    const conTitular = (await getParticipantes(params.competitionId)).map((p) => ({
      id: p.id,
      comunidadAutonomaId: p.comunidadAutonomaId ?? null,
      titular: p.titular ?? false,
    }));
    for (let i = 0; i < rows.length; i++) {
      const { provincia, comunidad, ...fila } = rows[i];
      // Solo se lee la columna que toca al nivel; la otra se ignora.
      const provinciaId = porProvincia ? buscarProvinciaId(provincia, provincias) : null;
      const comunidadAutonomaId = porProvincia ? null : buscarComunidadId(comunidad, comunidades);
      if (provinciaId === undefined) {
        errors.push(`Fila ${i + 2}: la provincia "${provincia}" no existe`);
        continue;
      }
      if (comunidadAutonomaId === undefined) {
        errors.push(`Fila ${i + 2}: la comunidad autónoma "${comunidad}" no existe`);
        continue;
      }
      const parsed = altaParticipanteSchema.safeParse({ ...fila, provinciaId, comunidadAutonomaId });
      if (!parsed.success) {
        errors.push(`Fila ${i + 2}: ${parsed.error.issues[0]?.message ?? "Datos inválidos"}`);
        continue;
      }
      const territorio = conTerritorio(nivel, parsed.data, conTitular);
      if ("error" in territorio) {
        errors.push(`Fila ${i + 2}: ${territorio.error}`);
        continue;
      }
      try {
        const alta = await darDeAlta(params.competitionId, territorio.datos, usados);
        if ("error" in alta) errors.push(`Fila ${i + 2}: ${alta.error}`);
        else {
          nuevos.push(alta.pescador);
          conTitular.push({ id: alta.pescador.id, ...territorio.datos });
        }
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

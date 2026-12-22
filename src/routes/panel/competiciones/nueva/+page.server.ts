import { adminsAsignables, filtrarAdminIds } from "$lib/acceso";
import { getUsers } from "$lib/db";
import { asignarAdmin } from "$lib/queries/acceso";
import { createCompetition, getCompetitionBySlug, listComunidadesAutonomas, listProvincias } from "$lib/queries/competitions";
import { crearAdminDesdeFormulario } from "$lib/server/alta-admin";
import { leerFormularioMapa } from "$lib/mapas";
import { createCompetitionSchema, generateSlug } from "$lib/validations-competition";
import { fail, redirect } from "@sveltejs/kit";

export const load = async ({ locals }) => {
  if (!locals.session) throw redirect(302, "/login");
  if (locals.session.rol !== "super_admin") throw redirect(302, "/panel");
  const [ccaa, provincias, usuarios] = await Promise.all([
    listComunidadesAutonomas(),
    listProvincias(),
    getUsers(),
  ]);
  return {
    admins: adminsAsignables(usuarios).map((u) => ({ id: u.id, nombre: u.nombre, email: u.email })),
    ccaa: ccaa.map((c) => ({ id: c.id, nombre: c.nombre })),
    provincias: provincias.map((p) => ({
      id: p.id,
      nombre: p.nombre,
      comunidadAutonomaId: p.comunidadAutonomaId,
    })),
  };
};

export const actions = {
  /** Crea un admin desde el popup del asistente; la página lo deja seleccionado. */
  crearAdmin: async ({ request, locals }) => {
    if (!locals.session || locals.session.rol !== "super_admin") {
      throw redirect(302, "/panel");
    }
    const resultado = await crearAdminDesdeFormulario(await request.formData());
    if (!resultado.ok) return fail(400, { errorAdmin: resultado.error });
    const { id, nombre, email } = resultado.admin;
    return { adminCreado: { id, nombre, email } };
  },

  crear: async ({ request, locals }) => {
    if (!locals.session || locals.session.rol !== "super_admin") {
      throw redirect(302, "/panel");
    }

    const form = await request.formData();
    const nombre = String(form.get("nombre") ?? "").trim();
    const edicion = String(form.get("edicion") ?? "").trim();
    const nivel = String(form.get("nivel") ?? "nacional");
    const fechaInicio = String(form.get("fechaInicio") ?? "");
    const fechaFin = String(form.get("fechaFin") ?? "");
    const lugar = String(form.get("lugar") ?? "").trim();
    const organizador = String(form.get("organizador") ?? "").trim();
    const estado = String(form.get("estado") ?? "borrador");
    const totalMangas = Number(form.get("totalMangas") ?? 4);
    const minimaLongitud = Number(form.get("minimaLongitud") ?? 19);
    const modalidad = String(form.get("modalidad") ?? "salmonidos_mosca");
    // El slug no se elige: siempre es nombre-edición.
    const slug = generateSlug(nombre, edicion);
    const descripcion = String(form.get("descripcion") ?? "").trim();
    const rios = String(form.get("rios") ?? "")
      .split(",")
      .map((v) => v.trim())
      .filter(Boolean);
    const mapa = leerFormularioMapa(form);
    if (!mapa.ok) return fail(400, { error: mapa.error });
    const comunidadAutonomaIdRaw = form.get("comunidadAutonomaId");
    const provinciaIdRaw = form.get("provinciaId");

    const comunidadAutonomaId =
      comunidadAutonomaIdRaw && String(comunidadAutonomaIdRaw).trim() !== ""
        ? Number(comunidadAutonomaIdRaw)
        : null;
    const provinciaId =
      provinciaIdRaw && String(provinciaIdRaw).trim() !== ""
        ? Number(provinciaIdRaw)
        : null;

    const parsed = createCompetitionSchema.safeParse({
      nombre,
      edicion,
      modalidad,
      slug,
      nivel,
      comunidadAutonomaId,
      provinciaId,
      estado,
      fechaInicio,
      fechaFin,
      lugar,
      organizador,
      organizadorUserId: null,
      totalMangas,
      minimaLongitud,
      rios,
      tramos: mapa.tramos,
      mapaUrl: mapa.mapaUrl,
      tramosMapa: mapa.tramosMapa,
      descripcion,
    });

    if (!parsed.success) {
      return fail(400, {
        error: parsed.error.issues[0]?.message ?? "Datos inválidos",
      });
    }

    if (await getCompetitionBySlug(parsed.data.slug)) {
      return fail(400, {
        error: "Ya existe una competición con ese nombre y edición. Cambia la edición o el nombre.",
      });
    }

    const adminIds = filtrarAdminIds(
      form.getAll("adminIds").map(String),
      await getUsers()
    );

    const created = await createCompetition(parsed.data);
    for (const adminId of adminIds) await asignarAdmin(created.id, adminId);
    throw redirect(302, `/panel/competiciones/${created.id}`);
  },
};

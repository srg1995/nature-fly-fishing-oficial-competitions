import { createAuditEntry, getCatches, getParticipanteById } from "$lib/db";
import { puntoDeTramo } from "$lib/mapas";
import { estadoAceptacion, huellaPlica, puedeAceptar, puedeAnotar } from "$lib/plica-pescador";
import { aceptarPlica, listAceptaciones, listFinalizaciones, plicaFinalizada } from "$lib/queries/aceptaciones";
import { contextoPescador } from "$lib/server/contexto-pescador";
import { fail, redirect } from "@sveltejs/kit";

export const load = async ({ locals }) => {
  const ctx = await contextoPescador(locals.session);
  if (!ctx) throw redirect(302, "/login");
  const { session, competitionId, competition, mangas, estado } = ctx;

  const [participante, capturas, aceptaciones, finalizaciones] = await Promise.all([
    getParticipanteById(competitionId, session.sub),
    getCatches(competitionId, { pescadorId: session.sub }),
    listAceptaciones(competitionId, session.sub),
    listFinalizaciones(competitionId),
  ]);
  const finalizada = (pescadorId: string, manga: number) =>
    finalizaciones.some((f) => f.pescadorId === pescadorId && f.manga === manga);
  if (!participante) throw redirect(302, "/logout");

  // Solo ve las mangas que el admin ha publicado. En las que pesca, la plica
  // que le ha hecho su controlador, para aceptarla.
  const mangasConPlica = mangas.map((manga) => {
    // Solo en las publicadas: en las demás `tramo` no viene.
    const m = { ...manga, punto: puntoDeTramo(competition.tramosMapa, manga.tramo) };
    if (m.visible && m.rol === "control") {
      // En las que controla: acceso a la plica de río, o por qué aún no.
      const anotar = puedeAnotar(m.manga, mangas, estado);
      return {
        ...m,
        plica: null,
        anotar: anotar.ok ? null : anotar.motivo,
        finalizada: m.controlaAId ? finalizada(m.controlaAId, m.manga) : false,
      };
    }
    if (!m.visible || m.rol !== "pesca") return { ...m, plica: null };
    const suyas = capturas
      .filter((c) => c.manga === m.manga)
      .sort((a, b) => (a.hora ?? "").localeCompare(b.hora ?? ""));
    const aceptacion = aceptaciones.find((a) => a.manga === m.manga);
    const fin = finalizada(session.sub, m.manga);
    const permiso = puedeAceptar(m.manga, mangas, estado, fin);
    return {
      ...m,
      plica: {
        capturas: suyas.map((c) => ({
          id: c.id,
          longitudCm: Number(c.longitudCm),
          valida: c.valida,
          bajoTalla: Number(c.longitudCm) < Number(competition.minimaLongitud),
          hora: c.hora ? c.hora.slice(0, 5) : null,
        })),
        huella: huellaPlica(suyas),
        aceptacion: estadoAceptacion(aceptacion?.huella, suyas),
        abierta: permiso.ok,
        finalizada: fin,
      },
    };
  });

  return {
    usuario: session.email,
    competicion: {
      nombre: competition.nombre,
      edicion: competition.edicion,
      lugar: competition.lugar,
      fechaInicio: competition.fechaInicio,
      fechaFin: competition.fechaFin,
      totalMangas: competition.totalMangas,
      tallaMinima: Number(competition.minimaLongitud),
      mapaUrl: competition.mapaUrl,
    },
    mangas: mangasConPlica,
    pescador: {
      nombre: `${participante.nombre} ${participante.apellidos ?? ""}`.trim(),
      plica: participante.plica,
      club: participante.club,
    },
  };
};

export const actions = {
  /** Acepta la plica que le ha hecho su controlador en una manga que pesca. */
  aceptar: async ({ locals, request }) => {
    const ctx = await contextoPescador(locals.session);
    if (!ctx) throw redirect(302, "/login");
    const { session, competitionId, mangas, estado } = ctx;

    const datos = await request.formData();
    const manga = Number(datos.get("manga"));
    const permiso = puedeAceptar(manga, mangas, estado, await plicaFinalizada(competitionId, session.sub, manga));
    if (!permiso.ok) return fail(400, { error: permiso.motivo });

    const capturas = await getCatches(competitionId, { pescadorId: session.sub, manga });
    const huella = huellaPlica(capturas);
    // Acepta lo que ha visto: si el controlador ha añadido o cambiado algo
    // entretanto, primero tiene que verlo.
    if (huella !== String(datos.get("huella") ?? "")) {
      return fail(409, { error: "Tu plica ha cambiado mientras la mirabas. Revísala y vuelve a aceptarla." });
    }
    await aceptarPlica(competitionId, session.sub, manga, huella);
    await createAuditEntry({
      competitionId,
      userId: null,
      accion: "ACEPTAR_PLICA",
      tabla: "plica_aceptaciones",
      registroId: null,
      datosAnteriores: null,
      datosNuevos: { pescadorId: session.sub, manga, capturas: capturas.length },
    });
    return { aceptada: manga };
  },
};

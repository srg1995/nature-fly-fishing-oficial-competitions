import { requireAnySession, toJsonResponse } from "$lib/auth-competition";
import { tramosDeKml, urlKml } from "$lib/mapas";
import type { RequestHandler } from "./$types";

/** Tramos y aparcamientos marcados en un mapa de My Maps, para el editor. */
export const GET: RequestHandler = async ({ url, locals, fetch }) => {
  try {
    requireAnySession(locals.session);
    const kml = urlKml(url.searchParams.get("mapa"));
    if (!kml) return Response.json({ error: "Tiene que ser un enlace de Google My Maps" }, { status: 400 });

    const respuesta = await fetch(kml, { signal: AbortSignal.timeout(8000) }).catch(() => null);
    const texto = respuesta?.ok ? await respuesta.text() : "";
    if (!texto.includes("<kml")) {
      return Response.json(
        { error: "No se ha podido leer el mapa. Comprueba que está compartido con cualquiera que tenga el enlace." },
        { status: 502 }
      );
    }
    return Response.json({ data: tramosDeKml(texto) });
  } catch (error) {
    return toJsonResponse(error);
  }
};

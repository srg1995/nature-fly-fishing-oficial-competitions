/**
 * Enlaces de Google Maps de la competición y de sus tramos.
 *
 * Un punto (el tramo o su aparcamiento) se guarda como texto: coordenadas
 * «lat,lng» o un enlace de Google Maps. No hace falta API key: los enlaces
 * abren la app de Maps en el móvil y el mapa general se ve en un iframe.
 */
import { z } from "zod";
import type { TramoMapa } from "@/types";
import { claveTramo } from "./lotes";

export type { TramoMapa };

export type Lectura = { ok: true; valor: string | null } | { ok: false; error: string };

const COORDENADAS = /^(-?\d{1,2}(?:\.\d+)?)\s*[,;\s]\s*(-?\d{1,3}(?:\.\d+)?)$/;
const DOMINIO_GOOGLE = /^(?:www\.|maps\.)?google\.(?:com|es|pt|fr)$/;

/** Solo enlaces https de Google Maps: acaban en un href o en un iframe. */
function urlDeMaps(texto: string): URL | null {
  let url: URL;
  try {
    url = new URL(texto);
  } catch {
    return null;
  }
  if (url.protocol !== "https:" || url.username || url.password || url.port) return null;
  if (url.hostname === "maps.app.goo.gl") return url;
  if (url.hostname === "goo.gl") return url.pathname.startsWith("/maps/") ? url : null;
  if (!DOMINIO_GOOGLE.test(url.hostname)) return null;
  return url.hostname.startsWith("maps.") || /^\/maps(?:\/|$)/.test(url.pathname) ? url : null;
}

/** Lee el punto que escribe el organizador; vacío es «sin punto». */
export function leerPunto(texto: string): Lectura {
  const limpio = texto.trim();
  if (!limpio) return { ok: true, valor: null };
  const m = COORDENADAS.exec(limpio);
  if (m) {
    const [lat, lng] = [Number(m[1]), Number(m[2])];
    if (Math.abs(lat) > 90 || Math.abs(lng) > 180) return { ok: false, error: "Coordenadas fuera de rango" };
    return { ok: true, valor: `${lat},${lng}` };
  }
  const url = urlDeMaps(limpio);
  if (url) return { ok: true, valor: url.href };
  return { ok: false, error: "Pega un enlace de Google Maps o unas coordenadas como 42.5298, -5.8483" };
}

/** Lee el enlace del mapa general; vacío es «sin mapa». */
export function leerMapaUrl(texto: string): Lectura {
  const limpio = texto.trim();
  if (!limpio) return { ok: true, valor: null };
  const url = urlDeMaps(limpio);
  return url ? { ok: true, valor: url.href } : { ok: false, error: "El mapa tiene que ser un enlace de Google Maps" };
}

/** «lat,lng» de un punto: el que se escribió o el del sitio marcado en el enlace. */
function coordenadasDe(punto: string): string | null {
  if (!punto.startsWith("https:")) return punto;
  // !3d…!4d… es el sitio marcado; @lat,lng sería solo el centro de la pantalla.
  const m = /!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/.exec(punto);
  return m ? `${m[1]},${m[2]}` : null;
}

/** Ruta en coche hasta el punto (o el propio enlace si no se sabe dónde está). */
export function enlaceRuta(punto: string): string {
  const coordenadas = coordenadasDe(punto);
  if (!coordenadas) return punto;
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(coordenadas)}`;
}

/** El punto en el mapa, sin ruta. */
export function enlaceVer(punto: string): string {
  if (punto.startsWith("https:")) return punto;
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(punto)}`;
}

/** URL para el iframe si es un mapa de My Maps; los demás enlaces no se pueden embeber. */
export function urlEmbebida(mapaUrl: string | null): string | null {
  const url = mapaUrl ? urlDeMaps(mapaUrl) : null;
  if (!url || !/^\/maps\/d\/(?:u\/\d+\/)?(?:viewer|edit|embed|view)$/.test(url.pathname)) return null;
  const mid = url.searchParams.get("mid");
  if (!mid) return null;
  const embed = new URL("https://www.google.com/maps/d/embed");
  embed.searchParams.set("mid", mid);
  for (const clave of ["ll", "z"]) {
    const valor = url.searchParams.get(clave);
    if (valor) embed.searchParams.set(clave, valor);
  }
  return embed.href;
}

/** Punto y aparcamiento de un tramo por su nombre («T 2» = «t2»), si tiene alguno. */
export function puntoDeTramo(tramosMapa: TramoMapa[], nombre: string | undefined): TramoMapa | null {
  if (!nombre) return null;
  const clave = claveTramo(nombre);
  const tramo = tramosMapa.find((t) => claveTramo(t.nombre) === clave);
  return tramo && (tramo.tramo || tramo.aparcamiento) ? tramo : null;
}

/** Une los tramos con punto y los que solo tienen nombre, sin repetir. */
export function unirTramos(tramosMapa: TramoMapa[], ...listas: string[][]): TramoMapa[] {
  const vistos = new Set<string>();
  const todos = [...tramosMapa, ...listas.flat().map((nombre) => ({ nombre: nombre.trim(), tramo: null, aparcamiento: null }))];
  return todos.filter((t) => {
    const clave = claveTramo(t.nombre);
    if (!clave || vistos.has(clave)) return false;
    vistos.add(clave);
    return true;
  });
}

const campo = (leer: (texto: string) => Lectura) =>
  z
    .string()
    .max(2000)
    .nullable()
    .default(null)
    .transform((texto, ctx) => {
      const lectura = leer(texto ?? "");
      if (lectura.ok) return lectura.valor;
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: lectura.error });
      return z.NEVER;
    });

export const mapaUrlSchema = campo(leerMapaUrl);

export const tramosMapaSchema = z
  .array(
    z.object({
      nombre: z.string().trim().min(1, "Cada tramo necesita un nombre").max(100),
      tramo: campo(leerPunto),
      aparcamiento: campo(leerPunto),
    })
  )
  .max(200)
  .superRefine((tramos, ctx) => {
    const vistos = new Set<string>();
    for (const { nombre } of tramos) {
      const clave = claveTramo(nombre);
      if (vistos.has(clave)) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: `El tramo ${nombre} está repetido` });
      }
      vistos.add(clave);
    }
  });

/** Lee el mapa y los tramos que envía el editor (los tramos, en JSON). */
export function leerFormularioMapa(
  form: FormData
): { ok: true; mapaUrl: string | null; tramosMapa: TramoMapa[]; tramos: string[] } | { ok: false; error: string } {
  let json: unknown;
  try {
    json = JSON.parse(String(form.get("tramosMapa") ?? "[]"));
  } catch {
    return { ok: false, error: "No se han podido leer los tramos" };
  }
  const parsed = z
    .object({ mapaUrl: mapaUrlSchema, tramosMapa: tramosMapaSchema })
    .safeParse({ mapaUrl: String(form.get("mapaUrl") ?? ""), tramosMapa: json });
  if (!parsed.success) {
    const { message, path } = parsed.error.issues[0];
    // path = ["tramosMapa", 3, "aparcamiento"]: se dice en qué tramo está el fallo.
    const fila = typeof path[1] === "number" ? `Tramo ${path[1] + 1} de la lista: ` : "";
    return { ok: false, error: fila + message };
  }
  return { ok: true, ...parsed.data, tramos: parsed.data.tramosMapa.map((t) => t.nombre) };
}

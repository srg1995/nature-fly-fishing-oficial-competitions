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

/** Identificador del mapa si el enlace es de My Maps; los demás no se pueden embeber ni leer. */
function midDe(mapaUrl: string | null): string | null {
  const url = mapaUrl ? urlDeMaps(mapaUrl) : null;
  if (!url || !/^\/maps\/d\/(?:u\/\d+\/)?(?:viewer|edit|embed|view)$/.test(url.pathname)) return null;
  return url.searchParams.get("mid") || null;
}

function urlMyMaps(pagina: "embed" | "viewer" | "kml", params: Record<string, string>): string {
  return `https://www.google.com/maps/d/${pagina}?${new URLSearchParams(params)}`;
}

/** URL para el iframe si es un mapa de My Maps. */
export function urlEmbebida(mapaUrl: string | null): string | null {
  const mid = midDe(mapaUrl);
  if (!mapaUrl || !mid) return null;
  const params: Record<string, string> = { mid };
  for (const clave of ["ll", "z"]) {
    const valor = new URL(mapaUrl).searchParams.get(clave);
    if (valor) params[clave] = valor;
  }
  return urlMyMaps("embed", params);
}

/** URL del KML (los puntos) de un mapa de My Maps. */
export function urlKml(mapaUrl: string | null): string | null {
  const mid = midDe(mapaUrl);
  return mid ? urlMyMaps("kml", { mid, forcekml: "1" }) : null;
}

/**
 * El mapa de la competición centrado en el punto, con el resto de marcas a la
 * vista. Null si no es de My Maps o no se saben las coordenadas.
 */
export function enlaceEnMapa(mapaUrl: string | null, punto: string): string | null {
  const mid = midDe(mapaUrl);
  const ll = coordenadasDe(punto);
  return mid && ll ? urlMyMaps("viewer", { mid, ll, z: "16" }) : null;
}

/** Clave para reconocer un tramo aunque se escriba distinto: «T 1», «Tramo 1» y «1» son el mismo. */
function claveDeMapa(nombre: string): string {
  return claveTramo(nombre).replace(/^(?:tramo|t)(?=\d+$)/, "");
}

/** Datos de un tramo por su nombre, si tiene punto, aparcamiento o notas. */
export function puntoDeTramo(tramosMapa: TramoMapa[], nombre: string | undefined): TramoMapa | null {
  if (!nombre) return null;
  const clave = claveDeMapa(nombre);
  const tramo = tramosMapa.find((t) => claveDeMapa(t.nombre) === clave);
  return tramo && (tramo.tramo || tramo.aparcamiento || tramo.notas) ? tramo : null;
}

/**
 * Tramos («T 1», «Tramo 1») y aparcamientos («P 1», «P 14 y 15») de un KML de
 * My Maps, por número. El resto de marcas (límites, caminos…) no se usan.
 */
export function tramosDeKml(kml: string): TramoMapa[] {
  const tramos = new Map<number, TramoMapa>();
  const de = (numero: number) => {
    const tramo = tramos.get(numero) ?? { nombre: `T${numero}`, tramo: null, aparcamiento: null };
    tramos.set(numero, tramo);
    return tramo;
  };
  for (const [, marca] of kml.matchAll(/<Placemark>([\s\S]*?)<\/Placemark>/g)) {
    const nombre = /<name>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/name>/.exec(marca)?.[1].trim() ?? "";
    // En KML va primero la longitud.
    const coordenadas = /<Point>[\s\S]*?<coordinates>\s*(-?[\d.]+),(-?[\d.]+)/.exec(marca);
    if (!coordenadas) continue;
    const punto = `${coordenadas[2]},${coordenadas[1]}`;
    const tramo = /^(?:tramo|t)[\s.]*(\d+)$/i.exec(nombre);
    if (tramo) de(Number(tramo[1])).tramo = punto;
    const aparcamiento = /^(?:parking|aparcamiento|p)[\s.]*(\d+(?:\s*(?:y|,|-|\/)\s*\d+)*)$/i.exec(nombre);
    for (const numero of aparcamiento?.[1].match(/\d+/g) ?? []) de(Number(numero)).aparcamiento = punto;
  }
  return [...tramos].sort(([a], [b]) => a - b).map(([, t]) => t);
}

/** La lista pasa a ser la del mapa; de los tramos que ya estaban se conservan el nombre y las notas. */
export function sustituirTramos(actuales: TramoMapa[], delMapa: TramoMapa[]): TramoMapa[] {
  return delMapa.map((t) => {
    const actual = actuales.find((a) => claveDeMapa(a.nombre) === claveDeMapa(t.nombre));
    return actual ? { ...t, nombre: actual.nombre, notas: actual.notas } : t;
  });
}

/** Pone en la lista los puntos leídos del mapa: respeta los nombres, añade los tramos que falten y los ordena. */
export function completarTramos(actuales: TramoMapa[], delMapa: TramoMapa[]): TramoMapa[] {
  const completados = actuales.map((t) => {
    const leido = puntoDeTramo(delMapa, t.nombre);
    return leido
      ? { ...t, tramo: leido.tramo ?? t.tramo, aparcamiento: leido.aparcamiento ?? t.aparcamiento }
      : t;
  });
  return unirTramos([...completados, ...delMapa]).sort((a, b) =>
    claveDeMapa(a.nombre).localeCompare(claveDeMapa(b.nombre), "es", { numeric: true })
  );
}

/** Une los tramos con punto y los que solo tienen nombre, sin repetir. */
export function unirTramos(tramosMapa: TramoMapa[], ...listas: string[][]): TramoMapa[] {
  const vistos = new Set<string>();
  const todos = [...tramosMapa, ...listas.flat().map((nombre) => ({ nombre: nombre.trim(), tramo: null, aparcamiento: null }))];
  return todos.filter((t) => {
    const clave = claveDeMapa(t.nombre);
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
      notas: z
        .string()
        .trim()
        .max(500, "Las notas no pueden pasar de 500 caracteres")
        .optional()
        .transform((notas) => notas || undefined),
    })
  )
  .max(200)
  .superRefine((tramos, ctx) => {
    const vistos = new Set<string>();
    for (const { nombre } of tramos) {
      const clave = claveDeMapa(nombre);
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

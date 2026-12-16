/**
 * Plica digital a pie de río.
 *
 * El controlador apunta cada captura en el móvil. Las capturas se guardan
 * primero en el dispositivo (localStorage) y se envían al servidor cuando hay
 * cobertura. Cada captura lleva un `uid` generado en el móvil: el servidor lo
 * guarda como `client_uid` único, así que reenviar la misma captura (p. ej.
 * porque se perdió la respuesta) nunca la duplica.
 */
import { z } from "zod";

export const MAX_CAPTURAS_POR_ENVIO = 500;

export const capturaRioSchema = z.object({
  uid: z.string().uuid(),
  pescadorId: z.string().uuid(),
  manga: z.number().int().min(1).max(10),
  longitudCm: z.number().min(1).max(200),
  hora: z
    .string()
    .regex(/^\d{2}:\d{2}$/)
    .nullable(),
});

export const sincronizarPlicaRioSchema = z.object({
  capturas: z.array(capturaRioSchema).min(1).max(MAX_CAPTURAS_POR_ENVIO),
});

export type CapturaRio = z.infer<typeof capturaRioSchema>;

const capturaLocalSchema = capturaRioSchema.extend({
  plica: z.string(),
  nombre: z.string(),
  creadaEn: z.number(),
  sincronizada: z.boolean(),
});

/** Captura tal y como se guarda en el móvil. */
export type CapturaLocal = z.infer<typeof capturaLocalSchema>;

export function claveCola(competitionId: string): string {
  return `plica-rio:${competitionId}:capturas`;
}

export function claveParticipantes(competitionId: string): string {
  return `plica-rio:${competitionId}:participantes`;
}

/** "HH:MM" en hora local del dispositivo. */
export function formatearHora(fecha: Date): string {
  const hh = String(fecha.getHours()).padStart(2, "0");
  const mm = String(fecha.getMinutes()).padStart(2, "0");
  return `${hh}:${mm}`;
}

/**
 * Lee la medida que el controlador está tecleando ("23,5"): número en cm con
 * un decimal como máximo, o null si aún no es válida.
 */
export function leerMedida(texto: string): number | null {
  const normalizado = texto.trim().replace(",", ".");
  if (!/^\d{1,3}(\.\d)?$/.test(normalizado)) return null;
  const valor = Number(normalizado);
  return valor >= 1 && valor <= 200 ? valor : null;
}

/**
 * Aplica una tecla del teclado numérico al texto de la medida.
 * Admite dígitos, "," (decimal) y "⌫" (borrar); limita a 3 enteros y 1 decimal.
 */
export function pulsarTecla(texto: string, tecla: string): string {
  if (tecla === "⌫") return texto.slice(0, -1);
  if (tecla === ",") {
    return texto === "" || texto.includes(",") ? texto : `${texto},`;
  }
  if (!/^\d$/.test(tecla)) return texto;
  const [enteros, decimales] = texto.split(",");
  if (decimales !== undefined) return decimales.length >= 1 ? texto : texto + tecla;
  if (enteros === "0") return tecla;
  return enteros.length >= 3 ? texto : texto + tecla;
}

export function nuevaCaptura(
  datos: { pescadorId: string; plica: string; nombre: string; manga: number; longitudCm: number },
  uid: string,
  ahora: Date
): CapturaLocal {
  return {
    ...datos,
    uid,
    hora: formatearHora(ahora),
    creadaEn: ahora.getTime(),
    sincronizada: false,
  };
}

/** Lee la cola guardada; descarta lo que no tenga el formato esperado. */
export function parsearCola(raw: string | null): CapturaLocal[] {
  if (!raw) return [];
  let datos: unknown;
  try {
    datos = JSON.parse(raw);
  } catch {
    return [];
  }
  if (!Array.isArray(datos)) return [];
  return datos.flatMap((d) => {
    const r = capturaLocalSchema.safeParse(d);
    return r.success ? [r.data] : [];
  });
}

export function pendientes(cola: readonly CapturaLocal[]): CapturaLocal[] {
  return cola.filter((c) => !c.sincronizada);
}

/** Lo que se envía al servidor (sin los campos solo locales). */
export function paraEnviar(cola: readonly CapturaLocal[]): CapturaRio[] {
  return pendientes(cola)
    .slice(0, MAX_CAPTURAS_POR_ENVIO)
    .map(({ uid, pescadorId, manga, longitudCm, hora }) => ({ uid, pescadorId, manga, longitudCm, hora }));
}

export function marcarSincronizadas(cola: readonly CapturaLocal[], uids: readonly string[]): CapturaLocal[] {
  const set = new Set(uids);
  return cola.map((c) => (set.has(c.uid) ? { ...c, sincronizada: true } : c));
}

/** Solo se pueden borrar desde el móvil las capturas que aún no se han enviado. */
export function borrarPendiente(cola: readonly CapturaLocal[], uid: string): CapturaLocal[] {
  return cola.filter((c) => c.uid !== uid || c.sincronizada);
}

/** Corrige la hora de una captura pendiente (p. ej. si se apuntó tarde). */
export function cambiarHora(cola: readonly CapturaLocal[], uid: string, hora: string): CapturaLocal[] {
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(hora)) return [...cola];
  return cola.map((c) => (c.uid === uid && !c.sincronizada ? { ...c, hora } : c));
}

/** Capturas de un pescador en una manga, de la más reciente a la más antigua. */
export function capturasDe(cola: readonly CapturaLocal[], pescadorId: string, manga: number): CapturaLocal[] {
  return cola
    .filter((c) => c.pescadorId === pescadorId && c.manga === manga)
    .sort((a, b) => b.creadaEn - a.creadaEn);
}

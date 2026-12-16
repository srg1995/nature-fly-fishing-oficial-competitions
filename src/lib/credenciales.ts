/**
 * Credenciales de pescadores: cada pescador recibe, en papel, un usuario y
 * una contraseña que solo valen para su competición.
 *
 * Usuario: el nombre del pescador y un identificador automático de 4 cifras,
 * p. ej. `ana-4821`. Es único en toda la app.
 * Contraseña: 6 caracteres sin los que se confunden al leer (0/o, 1/l/i).
 */

/** Letras y números fáciles de leer en papel y de teclear en el móvil. */
export const ALFABETO_LEGIBLE = "abcdefghjkmnpqrstuvwxyz23456789";
export const LONGITUD_PASSWORD = 6;
export const LONGITUD_CODIGO = 4;

/** Devuelve `n` enteros aleatorios en [0, max). Inyectable para los tests. */
export type GeneradorAleatorio = (n: number, max: number) => number[];

export const aleatorioSeguro: GeneradorAleatorio = (n, max) => {
  const valores = new Uint32Array(n);
  crypto.getRandomValues(valores);
  return Array.from(valores, (v) => v % max);
};

function cadenaAleatoria(longitud: number, aleatorio: GeneradorAleatorio): string {
  return aleatorio(longitud, ALFABETO_LEGIBLE.length)
    .map((i) => ALFABETO_LEGIBLE[i])
    .join("");
}

export function generarPassword(aleatorio: GeneradorAleatorio = aleatorioSeguro): string {
  return cadenaAleatoria(LONGITUD_PASSWORD, aleatorio);
}

/** Código interno de la competición (ya no forma parte del usuario del pescador). */
export function generarCodigoAcceso(aleatorio: GeneradorAleatorio = aleatorioSeguro): string {
  return cadenaAleatoria(LONGITUD_CODIGO, aleatorio);
}

/** Lo que se teclea en el login: un email es de staff; lo demás, de pescador. */
export function esUsuarioDePescador(identificador: string): boolean {
  return !identificador.includes("@");
}

/** Normaliza lo que teclea el pescador (mayúsculas, espacios). */
export function normalizarUsuario(identificador: string): string {
  return identificador.trim().toLowerCase().replace(/\s+/g, "");
}

/** Primera palabra del nombre, sin tildes ni símbolos: "José Luis" → "jose". */
export function baseUsuario(nombre: string): string {
  const primera = nombre
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .split(/\s+/)[0]
    .replace(/[^a-z0-9]/g, "");
  return primera.slice(0, 20) || "pescador";
}

/**
 * Usuario nuevo: el nombre y 4 cifras al azar que no use nadie más
 * (`ocupados` son todos los usuarios ya existentes en la app).
 */
export function generarUsuario(
  nombre: string,
  ocupados: Set<string>,
  aleatorio: GeneradorAleatorio = aleatorioSeguro
): string {
  const base = baseUsuario(nombre);
  for (let intento = 0; intento < 100; intento++) {
    const cifras = aleatorio(4, 10).join("");
    const usuario = `${base}-${cifras}`;
    if (!ocupados.has(usuario)) return usuario;
  }
  throw new Error(`No se ha podido generar un usuario libre para ${nombre}`);
}

export interface ParticipanteParaCredencial {
  id: string;
  nombre: string;
  usuario: string | null;
}

/**
 * Usuario de cada participante: conserva el que ya tenga y genera uno nuevo
 * para los demás, sin repetir ninguno de `ocupados` (que se actualiza).
 */
export function asignarUsuarios(
  participantes: ParticipanteParaCredencial[],
  ocupados: Set<string>,
  aleatorio: GeneradorAleatorio = aleatorioSeguro
): Array<{ id: string; nombre: string; usuario: string }> {
  return participantes.map((p) => {
    const usuario = p.usuario ?? generarUsuario(p.nombre, ocupados, aleatorio);
    ocupados.add(usuario);
    return { id: p.id, nombre: p.nombre, usuario };
  });
}

/**
 * Enlace del QR: abre el login con usuario y contraseña ya puestos. Van tras
 * el `#`, que el navegador no envía al servidor ni queda en sus registros.
 */
export function enlaceLoginConCredenciales(
  origen: string,
  usuario: string,
  password: string
): string {
  const params = new URLSearchParams({ u: usuario, p: password });
  return `${origen.replace(/\/$/, "")}/login#${params.toString()}`;
}

/** Lee usuario y contraseña del `#` del enlace del QR. */
export function leerCredencialesDeHash(
  hash: string
): { usuario: string; password: string } | null {
  const params = new URLSearchParams(hash.replace(/^#/, ""));
  const usuario = params.get("u");
  const password = params.get("p");
  if (!usuario || !password) return null;
  return { usuario, password };
}

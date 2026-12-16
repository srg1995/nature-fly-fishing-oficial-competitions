/**
 * Credenciales de pescadores: cada pescador recibe, en papel, un usuario y
 * una contraseña que solo valen para su competición.
 *
 * Usuario: `<código de la competición>-<plica>`, p. ej. `kzt4-007`.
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

export function generarCodigoAcceso(aleatorio: GeneradorAleatorio = aleatorioSeguro): string {
  return cadenaAleatoria(LONGITUD_CODIGO, aleatorio);
}

/** Código de acceso válido: 2 a 12 letras minúsculas o números. */
export function esCodigoAccesoValido(codigo: string): boolean {
  return /^[a-z0-9]{2,12}$/.test(codigo);
}

/**
 * Normaliza la plica para el usuario: los números se rellenan a 3 cifras
 * (`7` → `007`) y el resto se pasa a minúsculas sin espacios ni símbolos.
 * Devuelve null si la plica queda vacía.
 */
export function normalizarPlica(plica: string): string | null {
  const limpia = plica.trim().toLowerCase().replace(/[^a-z0-9]/g, "");
  if (limpia === "") return null;
  if (/^\d+$/.test(limpia)) {
    return String(Number(limpia)).padStart(3, "0");
  }
  return limpia;
}

export function formarUsuario(codigoAcceso: string, plica: string): string | null {
  const plicaNormalizada = normalizarPlica(plica);
  if (!plicaNormalizada) return null;
  return `${codigoAcceso}-${plicaNormalizada}`;
}

/** Lo que se teclea en el login: un email es de staff; lo demás, de pescador. */
export function esUsuarioDePescador(identificador: string): boolean {
  return !identificador.includes("@");
}

/** Normaliza lo que teclea el pescador (mayúsculas, espacios). */
export function normalizarUsuario(identificador: string): string {
  return identificador.trim().toLowerCase().replace(/\s+/g, "");
}

export interface ParticipanteSinCredencial {
  id: string;
  nombre: string;
  plica: string;
}

export interface PlanCredenciales {
  /** Participantes a los que se les puede generar usuario. */
  asignables: Array<{ id: string; nombre: string; plica: string; usuario: string }>;
  /** Participantes sin plica o con una plica repetida: hay que corregirlos antes. */
  errores: string[];
}

/**
 * Decide el usuario de cada participante y detecta los problemas que
 * impedirían generarlo (plica vacía o dos participantes con la misma plica).
 */
export function planificarCredenciales(
  codigoAcceso: string,
  participantes: ParticipanteSinCredencial[]
): PlanCredenciales {
  const porUsuario = new Map<string, ParticipanteSinCredencial[]>();
  const errores: string[] = [];

  for (const p of participantes) {
    const usuario = formarUsuario(codigoAcceso, p.plica);
    if (!usuario) {
      errores.push(`${p.nombre}: no tiene nº de plica`);
      continue;
    }
    porUsuario.set(usuario, [...(porUsuario.get(usuario) ?? []), p]);
  }

  const asignables: PlanCredenciales["asignables"] = [];
  for (const [usuario, grupo] of porUsuario) {
    if (grupo.length > 1) {
      errores.push(
        `Plica ${grupo[0].plica} repetida: ${grupo.map((p) => p.nombre).join(", ")}`
      );
      continue;
    }
    const [p] = grupo;
    asignables.push({ id: p.id, nombre: p.nombre, plica: p.plica, usuario });
  }

  return { asignables, errores };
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

import { nombreCortoComunidad } from "./banderas";

/**
 * Datos de alta de un participante: validación del DNI/NIE, fecha de
 * nacimiento y número de inscripción.
 */

const LETRAS_DNI = "TRWAGMYFPDXBNJZSQVHLCKE";

/** Quita espacios y guiones y pasa a mayúsculas: `12.345.678-z` → `12345678Z`. */
export function normalizarDocumento(documento: string): string {
  return documento.toUpperCase().replace(/[\s.-]/g, "");
}

/** DNI (8 cifras y letra) o NIE (X/Y/Z, 7 cifras y letra) con la letra de control correcta. */
export function esDocumentoValido(documento: string): boolean {
  const doc = normalizarDocumento(documento);
  const m = /^([XYZ]?)(\d{7,8})([A-Z])$/.exec(doc);
  if (!m) return false;
  const [, prefijoNie, cifras, letra] = m;
  if (prefijoNie === "" && cifras.length !== 8) return false;
  if (prefijoNie !== "" && cifras.length !== 7) return false;
  // En el NIE, X, Y y Z valen 0, 1 y 2 delante de las cifras.
  const numero = Number(prefijoNie === "" ? cifras : `${"XYZ".indexOf(prefijoNie)}${cifras}`);
  return LETRAS_DNI[numero % 23] === letra;
}

function aIso(anio: number, mes: number, dia: number): string | null {
  const fecha = new Date(Date.UTC(anio, mes - 1, dia));
  if (
    fecha.getUTCFullYear() !== anio ||
    fecha.getUTCMonth() !== mes - 1 ||
    fecha.getUTCDate() !== dia
  ) {
    return null;
  }
  return fecha.toISOString().slice(0, 10);
}

/**
 * Convierte la fecha de nacimiento a `AAAA-MM-DD`. Acepta `AAAA-MM-DD`,
 * `DD/MM/AAAA` (o con guiones) y fechas de Excel (número de serie o Date).
 * Devuelve null si no es una fecha válida.
 */
export function normalizarFechaNacimiento(valor: unknown): string | null {
  if (valor instanceof Date) {
    return Number.isNaN(valor.getTime()) ? null : aIso(valor.getFullYear(), valor.getMonth() + 1, valor.getDate());
  }
  if (typeof valor === "number" && Number.isFinite(valor)) {
    // Excel cuenta los días desde el 30/12/1899.
    const fecha = new Date(Date.UTC(1899, 11, 30) + Math.round(valor) * 86_400_000);
    return fecha.toISOString().slice(0, 10);
  }
  if (typeof valor !== "string") return null;
  const texto = valor.trim();
  let m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(texto);
  if (m) return aIso(Number(m[1]), Number(m[2]), Number(m[3]));
  m = /^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/.exec(texto);
  if (m) return aIso(Number(m[3]), Number(m[2]), Number(m[1]));
  return null;
}

/** Fecha de nacimiento razonable: desde 1900 y no posterior a hoy. */
export function esFechaNacimientoValida(iso: string, hoy: Date = new Date()): boolean {
  return iso >= "1900-01-01" && iso <= hoy.toISOString().slice(0, 10);
}

/**
 * Número de inscripción del siguiente participante: uno más que el mayor
 * número ya usado en la competición. Se usa para formar su usuario.
 */
export function siguienteNumeroInscripcion(usados: string[]): string {
  const max = usados.reduce((acc, n) => {
    const valor = /^\d+$/.test(n.trim()) ? Number(n.trim()) : 0;
    return Math.max(acc, valor);
  }, 0);
  return String(max + 1);
}

/** Minúsculas, sin tildes ni espacios sobrantes: `  León ` → `leon`. */
function normalizarNombre(nombre: string): string {
  return nombre
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Busca la provincia por su nombre sin distinguir tildes ni mayúsculas.
 * Devuelve `null` si el nombre está vacío y `undefined` si no existe.
 */
export function buscarProvinciaId(
  nombre: string,
  provincias: { id: number; nombre: string }[]
): number | null | undefined {
  const buscado = normalizarNombre(nombre);
  if (buscado === "") return null;
  return provincias.find((p) => normalizarNombre(p.nombre) === buscado)?.id;
}

/**
 * Busca la comunidad autónoma por su nombre oficial («Madrid, Comunidad de»)
 * o el corto («Madrid»), sin distinguir tildes ni mayúsculas.
 * Devuelve `null` si el nombre está vacío y `undefined` si no existe.
 */
export function buscarComunidadId(
  nombre: string,
  comunidades: { id: number; nombre: string }[]
): number | null | undefined {
  const buscado = normalizarNombre(nombre);
  if (buscado === "") return null;
  return comunidades.find(
    (c) => normalizarNombre(c.nombre) === buscado || normalizarNombre(nombreCortoComunidad(c.nombre)) === buscado
  )?.id;
}

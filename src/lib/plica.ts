/**
 * Registro rápido de plicas.
 *
 * Una plica es la hoja de control de un pescador en una manga: se identifica
 * por el número de plica del participante y recoge todas las medidas (cm) de
 * sus capturas. En vez de meter las capturas de una en una, se escriben todas
 * seguidas ("23,5 31 18") y se guardan de golpe.
 */
import { calcularPuntos, esTallaMinima } from "./puntuacion";

export const LONGITUD_MAXIMA_CM = 200;
export const MAX_MEDIDAS_POR_PLICA = 100;

export interface MedidasParseadas {
  medidas: number[];
  errores: string[];
}

/**
 * Convierte el texto de una plica en una lista de medidas en cm.
 *
 * - Separadores: espacios, saltos de línea, punto y coma, "/", "+" y "|".
 * - Decimales con coma o con punto: "23,5" y "23.5" son 23,5 cm.
 * - Se redondea a un decimal.
 */
export function parsearMedidas(texto: string): MedidasParseadas {
  const medidas: number[] = [];
  const errores: string[] = [];

  const tokens = texto
    .split(/[\s;/+|]+/)
    .map((t) => t.trim())
    .filter((t) => t.length > 0);

  for (const token of tokens) {
    const normalizado = token.replace(",", ".");
    if (!/^\d+(\.\d+)?$/.test(normalizado)) {
      errores.push(`"${token}" no es una medida válida`);
      continue;
    }
    const valor = Math.round(Number(normalizado) * 10) / 10;
    if (valor <= 0 || valor > LONGITUD_MAXIMA_CM) {
      errores.push(`${token} cm está fuera de rango (1-${LONGITUD_MAXIMA_CM})`);
      continue;
    }
    medidas.push(valor);
  }

  if (medidas.length > MAX_MEDIDAS_POR_PLICA) {
    errores.push(`Máximo ${MAX_MEDIDAS_POR_PLICA} capturas por plica`);
  }

  return { medidas, errores };
}

/** Normaliza un número de plica: sin espacios, sin ceros a la izquierda, en mayúsculas. */
export function normalizarPlica(plica: string): string {
  const limpio = plica.trim().replace(/\s+/g, "").toUpperCase();
  const sinCeros = limpio.replace(/^0+(?=.)/, "");
  return sinCeros;
}

/** Busca el participante cuya plica coincide (ignorando ceros a la izquierda y mayúsculas). */
export function buscarPorPlica<T extends { plica: string }>(
  participantes: readonly T[],
  plica: string
): T | null {
  const buscada = normalizarPlica(plica);
  if (!buscada) return null;
  return participantes.find((p) => normalizarPlica(p.plica) === buscada) ?? null;
}

export interface ResumenPlica {
  capturas: number;
  tallaMinima: number;
  menores: number;
  totalCm: number;
  mejorPieza: number;
  puntos: number;
}

/** Resumen de una plica tal y como puntuará en la clasificación. */
export function resumirPlica(medidas: readonly number[]): ResumenPlica {
  const tallaMinima = medidas.filter(esTallaMinima).length;
  const totalCm = Math.round(medidas.reduce((acc, m) => acc + m, 0) * 10) / 10;
  return {
    capturas: medidas.length,
    tallaMinima,
    menores: medidas.length - tallaMinima,
    totalCm,
    mejorPieza: medidas.length ? Math.max(...medidas) : 0,
    puntos: Math.round(medidas.reduce((acc, m) => acc + calcularPuntos(m), 0)),
  };
}

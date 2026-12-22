/**
 * Clasificación con el detalle de cada pescador: una fila por manga que ha
 * pescado, con su tramo, las tallas, el nº de capturas, el puesto en la manga,
 * los puntos y la mayor pieza.
 *
 * Se ordena por puntos; a igualdad, más capturas válidas y después mayor pieza.
 */
import type { MangaDeLote } from "@/db/schema";
import { banderaDeComunidad, nombreCortoComunidad } from "./banderas";

export interface PescadorParaClasificacion {
  id: string;
  nombre: string;
  apellidos?: string | null;
  plica: string;
  club?: string | null;
  provincia?: string | null;
  comunidadAutonoma?: string | null;
  loteId?: string | null;
  altaCompeticion?: boolean;
  /** Titular de su comunidad (nacionales): puntúa en la clasificación por comunidad. */
  titular?: boolean;
}

export interface CapturaParaClasificacion {
  pescadorId: string;
  manga: number;
  tramo: string;
  longitudCm: number | string;
  puntos: number | string;
  valida: boolean;
}

export interface LoteParaClasificacion {
  id: string;
  mangas: readonly MangaDeLote[];
}

export interface MangaDeClasificacion {
  manga: number;
  tramo: string;
  /** Tallas que llegan a la mínima, de mayor a menor. */
  tallas: number[];
  /** Capturas válidas por debajo de la talla mínima. */
  menores: number;
  /** Capturas válidas (todas, también las menores). */
  capturas: number;
  puntos: number;
  mayor: number;
  /** Puesto entre los que pescan esa manga. */
  puesto: number;
}

export interface FilaClasificacion {
  posicion: number;
  pescadorId: string;
  nombre: string;
  plica: string;
  altaCompeticion: boolean;
  titular: boolean;
  /** Comunidad autónoma (nombre corto), o null si no tiene. */
  comunidad: string | null;
  /** Comunidad autónoma (nombre corto); si no tiene, la provincia o el club. */
  territorio: string;
  /** Bandera de su comunidad autónoma (ruta en /banderas), o null. */
  bandera: string | null;
  sumaPuestos: number;
  mejorPuesto: number | null;
  capturas: number;
  puntos: number;
  mayor: number;
  mangas: MangaDeClasificacion[];
}

interface Totales {
  puntos: number;
  capturas: number;
  mayor: number;
}

/** Mayor primero: puntos, capturas válidas y mayor pieza. */
function comparar(a: Totales, b: Totales): number {
  return b.puntos - a.puntos || b.capturas - a.capturas || b.mayor - a.mayor;
}

/** Puestos con empates (1, 1, 3…) para una lista ya ordenada. */
function puestos<T extends Totales>(ordenados: readonly T[]): number[] {
  const res: number[] = [];
  ordenados.forEach((x, i) => {
    res.push(i > 0 && comparar(ordenados[i - 1], x) === 0 ? res[i - 1] : i + 1);
  });
  return res;
}

export function clasificacionDetallada(
  pescadores: readonly PescadorParaClasificacion[],
  capturas: readonly CapturaParaClasificacion[],
  lotes: readonly LoteParaClasificacion[],
  tallaMinima: number
): FilaClasificacion[] {
  const lotePorId = new Map(lotes.map((l) => [l.id, l]));

  // Mangas que pesca cada uno: las de su lote y, además, cualquiera con capturas.
  const mangasDe = new Map<string, Map<number, MangaDeClasificacion>>();
  for (const p of pescadores) {
    const mapa = new Map<number, MangaDeClasificacion>();
    for (const m of (p.loteId && lotePorId.get(p.loteId)?.mangas) || []) {
      if (m.rol !== "pesca") continue;
      mapa.set(m.manga, { manga: m.manga, tramo: m.tramo, tallas: [], menores: 0, capturas: 0, puntos: 0, mayor: 0, puesto: 0 });
    }
    mangasDe.set(p.id, mapa);
  }
  for (const c of capturas) {
    const mapa = mangasDe.get(c.pescadorId);
    if (!mapa) continue;
    let m = mapa.get(c.manga);
    if (!m) {
      m = { manga: c.manga, tramo: c.tramo, tallas: [], menores: 0, capturas: 0, puntos: 0, mayor: 0, puesto: 0 };
      mapa.set(c.manga, m);
    }
    if (!c.valida) continue;
    const cm = Number(c.longitudCm);
    m.capturas += 1;
    m.puntos += Number(c.puntos);
    m.mayor = Math.max(m.mayor, cm);
    if (cm >= tallaMinima) m.tallas.push(cm);
    else m.menores += 1;
  }

  // Puesto de cada uno dentro de cada manga.
  const porManga = new Map<number, MangaDeClasificacion[]>();
  for (const mapa of mangasDe.values()) {
    for (const m of mapa.values()) {
      m.tallas.sort((a, b) => b - a);
      porManga.set(m.manga, [...(porManga.get(m.manga) ?? []), m]);
    }
  }
  for (const lista of porManga.values()) {
    lista.sort(comparar);
    const p = puestos(lista);
    lista.forEach((m, i) => (m.puesto = p[i]));
  }

  const filas = pescadores.map((p) => {
    const mangas = [...(mangasDe.get(p.id)?.values() ?? [])].sort((a, b) => a.manga - b.manga);
    return {
      posicion: 0,
      pescadorId: p.id,
      nombre: `${p.nombre} ${p.apellidos ?? ""}`.trim(),
      plica: p.plica,
      altaCompeticion: p.altaCompeticion ?? false,
      titular: p.titular ?? false,
      comunidad: p.comunidadAutonoma ? nombreCortoComunidad(p.comunidadAutonoma) : null,
      territorio: (p.comunidadAutonoma && nombreCortoComunidad(p.comunidadAutonoma)) || p.provincia || p.club?.trim() || "",
      bandera: banderaDeComunidad(p.comunidadAutonoma),
      sumaPuestos: mangas.reduce((s, m) => s + m.puesto, 0),
      mejorPuesto: mangas.length ? Math.min(...mangas.map((m) => m.puesto)) : null,
      capturas: mangas.reduce((s, m) => s + m.capturas, 0),
      puntos: mangas.reduce((s, m) => s + m.puntos, 0),
      mayor: mangas.reduce((s, m) => Math.max(s, m.mayor), 0),
      mangas,
    };
  });
  filas.sort(comparar);
  const p = puestos(filas);
  return filas.map((f, i) => ({ ...f, posicion: p[i] }));
}

/** "36 - 33 - 30 (+2) (5 pzs.)": tallas, menores de la mínima y total de piezas. */
export function textoTallas(m: Pick<MangaDeClasificacion, "tallas" | "menores" | "capturas">): string {
  const partes = [m.tallas.join(" - ")];
  if (m.menores > 0) partes.push(`(+${m.menores})`);
  partes.push(`(${m.capturas} ${m.capturas === 1 ? "pz." : "pzs."})`);
  return partes.filter(Boolean).join(" ");
}

// ─── Clasificación por comunidad (nacionales) ────────────────────────────────

export interface ClasificacionComunidad {
  posicion: number;
  comunidad: string;
  bandera: string | null;
  /** Suma de los puestos de sus titulares (con penalización por cada hueco). */
  suma: number;
  /** Titulares que puntúan (como mucho `maxTitulares`). */
  titulares: number;
  /** Todos sus pescadores: primero los titulares y luego el resto, cada grupo por puesto. */
  pescadores: FilaClasificacion[];
}

/**
 * Clasificación por comunidad: solo cuentan sus titulares (los primeros
 * `maxTitulares` por puesto), aunque otros de su comunidad queden mejor. Gana
 * la menor suma de puestos individuales; cada titular que falte cuenta como el
 * último puesto más uno. A igualdad, el mejor puesto de sus titulares.
 */
export function clasificacionPorComunidad(
  filas: readonly FilaClasificacion[],
  maxTitulares = 4
): ClasificacionComunidad[] {
  const penalizacion = filas.length + 1;
  const grupos = new Map<string, FilaClasificacion[]>();
  for (const f of filas) {
    if (!f.comunidad) continue;
    grupos.set(f.comunidad, [...(grupos.get(f.comunidad) ?? []), f]);
  }
  const porPuesto = (a: FilaClasificacion, b: FilaClasificacion) => a.posicion - b.posicion;
  const comunidades = [...grupos].map(([comunidad, lista]) => {
    const titulares = lista.filter((f) => f.titular).sort(porPuesto).slice(0, maxTitulares);
    const resto = lista.filter((f) => !titulares.includes(f)).sort(porPuesto);
    return {
      posicion: 0,
      comunidad,
      bandera: lista[0].bandera,
      suma: titulares.reduce((s, f) => s + f.posicion, 0) + (maxTitulares - titulares.length) * penalizacion,
      titulares: titulares.length,
      mejor: titulares[0]?.posicion ?? Infinity,
      pescadores: [...titulares.map((f) => ({ ...f, titular: true })), ...resto.map((f) => ({ ...f, titular: false }))],
    };
  });
  comunidades.sort((a, b) => a.suma - b.suma || a.mejor - b.mejor || a.comunidad.localeCompare(b.comunidad, "es"));
  const res: ClasificacionComunidad[] = [];
  comunidades.forEach(({ mejor, ...c }, i) => {
    const prev = comunidades[i - 1];
    const empate = prev && prev.suma === c.suma && prev.mejor === mejor;
    res.push({ ...c, posicion: empate ? res[i - 1].posicion : i + 1 });
  });
  return res;
}

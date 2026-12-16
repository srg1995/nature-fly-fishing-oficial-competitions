/**
 * Ciclo de vida de una competición y qué hace falta para pasar de un estado a
 * otro: borrador → publicada → en curso → finalizada → archivada.
 */
import type { EstadoCompeticion } from "@/types";

export interface Transicion {
  a: EstadoCompeticion;
  etiqueta: string;
  descripcion: string;
  /** Pide confirmación antes de aplicarla. */
  confirmar?: string;
}

const TRANSICIONES: Record<EstadoCompeticion, Transicion[]> = {
  borrador: [
    { a: "publicada", etiqueta: "Publicar", descripcion: "Sale en la web pública para que se pueda consultar." },
  ],
  publicada: [
    {
      a: "en_curso",
      etiqueta: "Comenzar competición",
      descripcion: "Empieza la competición: ya se pueden publicar las mangas a los pescadores.",
      confirmar: "¿Comenzar la competición? Asegúrate de que el sorteo (lotes) está cargado.",
    },
    { a: "borrador", etiqueta: "Volver a borrador", descripcion: "Deja de salir en la web pública." },
  ],
  en_curso: [
    {
      a: "finalizada",
      etiqueta: "Finalizar competición",
      descripcion: "Termina la competición cuando todas las mangas están cerradas.",
      confirmar: "¿Finalizar la competición? Ya no se podrán publicar más mangas.",
    },
  ],
  finalizada: [
    { a: "en_curso", etiqueta: "Reabrir", descripcion: "Vuelve a ponerla en curso para corregir algo." },
    {
      a: "archivada",
      etiqueta: "Archivar",
      descripcion: "La guarda como histórico; los pescadores ya no pueden entrar.",
      confirmar: "¿Archivar la competición? Los pescadores ya no podrán entrar.",
    },
  ],
  archivada: [],
};

export function transicionesDesde(estado: EstadoCompeticion): Transicion[] {
  return TRANSICIONES[estado];
}

export interface ContextoCompeticion {
  participantes: number;
  lotes: number;
  sinLote: number;
  totalMangas: number;
  mangasCerradas: number;
}

/** Motivo por el que no se puede pasar a `destino` desde `estado`, o null si se puede. */
export function bloqueoTransicion(
  estado: EstadoCompeticion,
  destino: EstadoCompeticion,
  ctx: ContextoCompeticion
): string | null {
  if (!transicionesDesde(estado).some((t) => t.a === destino)) {
    return "Ese cambio de estado no está permitido";
  }
  if (destino === "en_curso" && estado === "publicada") {
    if (ctx.participantes === 0) return "Da de alta a los participantes antes de comenzar";
    if (ctx.lotes !== ctx.participantes) {
      return `Tiene que haber un lote por participante (hay ${ctx.lotes} lotes y ${ctx.participantes} participantes)`;
    }
    if (ctx.sinLote > 0) {
      return ctx.sinLote === 1 ? "Hay 1 pescador sin lote asignado" : `Hay ${ctx.sinLote} pescadores sin lote asignado`;
    }
  }
  if (destino === "finalizada" && ctx.mangasCerradas < ctx.totalMangas) {
    return `Cierra todas las mangas antes de finalizar (cerradas ${ctx.mangasCerradas} de ${ctx.totalMangas})`;
  }
  return null;
}

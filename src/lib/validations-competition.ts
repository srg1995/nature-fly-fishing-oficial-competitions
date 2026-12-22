import { z } from "zod";
import type { ModalidadCompeticion, NivelCompeticion } from "@/types";
import { mapaUrlSchema, tramosMapaSchema } from "./mapas";

/** Modalidades de competición, en el orden en que se muestran. */
export const MODALIDADES_COMPETICION = [
  "salmonidos_mosca",
  "salmonidos_lance",
  "salmonidos_mosca_duos",
  "salmonidos_lance_duos",
] as const satisfies readonly ModalidadCompeticion[];

export const modalidadLabel: Record<ModalidadCompeticion, string> = {
  salmonidos_mosca: "Salmónidos mosca",
  salmonidos_lance: "Salmónidos lance",
  salmonidos_mosca_duos: "Salmónidos mosca dúos",
  salmonidos_lance_duos: "Salmónidos lance dúos",
};

export function esModalidadCompeticion(valor: string): valor is ModalidadCompeticion {
  return (MODALIDADES_COMPETICION as readonly string[]).includes(valor);
}

/** Las modalidades de dúos se compiten por parejas. */
export function esModalidadDuos(modalidad: ModalidadCompeticion): boolean {
  return modalidad.endsWith("_duos");
}

/** Niveles de competición, en el orden en que se muestran. */
export const NIVELES_COMPETICION: readonly NivelCompeticion[] = [
  "nacional",
  "autonomica",
  "provincial",
  "social",
  "open",
];

export function esNivelCompeticion(valor: string): valor is NivelCompeticion {
  return (NIVELES_COMPETICION as readonly string[]).includes(valor);
}

/**
 * Territorio que exige cada nivel: autonómica pide comunidad; provincial,
 * comunidad y provincia. Nacional, social y open no llevan territorio.
 */
export function territorioDeNivel(nivel: NivelCompeticion): "ninguno" | "comunidad" | "provincia" {
  if (nivel === "autonomica") return "comunidad";
  if (nivel === "provincial") return "provincia";
  return "ninguno";
}

const isoDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Formato de fecha inválido (YYYY-MM-DD)");

const baseFields = {
  nombre: z.string().min(3, "El nombre debe tener al menos 3 caracteres").max(200),
  edicion: z.string().max(50).default(""),
  modalidad: z.enum(MODALIDADES_COMPETICION).default("salmonidos_mosca"),
  slug: z
    .string()
    .min(3)
    .max(200)
    .regex(
      /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
      "Slug inválido (minúsculas, números y guiones)"
    ),
  estado: z
    .enum(["borrador", "publicada", "en_curso", "finalizada", "archivada"])
    .default("borrador"),
  fechaInicio: isoDate,
  fechaFin: isoDate,
  lugar: z.string().max(200).default(""),
  organizador: z.string().max(200).default(""),
  organizadorUserId: z.string().uuid().nullable().default(null),
  totalMangas: z.number().int().min(1).max(10).default(4),
  minimaLongitud: z.number().int("La talla mínima es en centímetros enteros").min(1).max(100).default(19),
  rios: z.array(z.string().max(100)).default([]),
  tramos: z.array(z.string().max(100)).default([]),
  mapaUrl: mapaUrlSchema,
  tramosMapa: tramosMapaSchema.default([]),
  descripcion: z.string().max(4000).default(""),
};

const nacionalSchema = z.object({
  ...baseFields,
  nivel: z.literal("nacional"),
  comunidadAutonomaId: z.null().default(null),
  provinciaId: z.null().default(null),
});

// Social (de club) y open (abierta a cualquiera): sin territorio, como nacional.
const socialSchema = nacionalSchema.extend({ nivel: z.literal("social") });
const openSchema = nacionalSchema.extend({ nivel: z.literal("open") });

const autonomicaSchema = z.object({
  ...baseFields,
  nivel: z.literal("autonomica"),
  comunidadAutonomaId: z.number().int().positive(),
  provinciaId: z.null().default(null),
});

const provincialSchema = z.object({
  ...baseFields,
  nivel: z.literal("provincial"),
  comunidadAutonomaId: z.number().int().positive(),
  provinciaId: z.number().int().positive(),
});

export const createCompetitionSchema = z
  .discriminatedUnion("nivel", [
    nacionalSchema,
    autonomicaSchema,
    provincialSchema,
    socialSchema,
    openSchema,
  ])
  .refine((data) => data.fechaFin >= data.fechaInicio, {
    message: "La fecha de fin debe ser igual o posterior a la fecha de inicio",
    path: ["fechaFin"],
  });

export const updateCompetitionSchema = z.object({
  nombre: baseFields.nombre.optional(),
  edicion: baseFields.edicion.optional(),
  modalidad: baseFields.modalidad.optional(),
  estado: baseFields.estado.optional(),
  fechaInicio: isoDate.optional(),
  fechaFin: isoDate.optional(),
  lugar: baseFields.lugar.optional(),
  organizador: baseFields.organizador.optional(),
  organizadorUserId: z.string().uuid().nullable().optional(),
  totalMangas: baseFields.totalMangas.optional(),
  minimaLongitud: baseFields.minimaLongitud.optional(),
  rios: baseFields.rios.optional(),
  tramos: baseFields.tramos.optional(),
  mapaUrl: baseFields.mapaUrl.optional(),
  tramosMapa: tramosMapaSchema.optional(),
  descripcion: baseFields.descripcion.optional(),
});

export type CreateCompetitionFormValues = z.infer<typeof createCompetitionSchema>;
export type UpdateCompetitionFormValues = z.infer<typeof updateCompetitionSchema>;

export function generateSlug(nombre: string, edicion?: string): string {
  const base = [nombre, edicion]
    .filter((x): x is string => Boolean(x))
    .join(" ")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return base;
}

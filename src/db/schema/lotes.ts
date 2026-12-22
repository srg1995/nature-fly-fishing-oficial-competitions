import { index, integer, jsonb, pgTable, timestamp, unique, uuid } from "drizzle-orm/pg-core";
import { competitions } from "./competitions";

export type RolEnManga = "pesca" | "control";

export interface MangaDeLote {
  manga: number;
  tramo: string;
  rol: RolEnManga;
}

/** Lotes del sorteo: por cada manga, un tramo y si se pesca o se controla. */
export const lotes = pgTable(
  "lotes",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    competitionId: uuid("competition_id")
      .notNull()
      .references(() => competitions.id, { onDelete: "cascade" }),
    numero: integer("numero").notNull(),
    mangas: jsonb("mangas").$type<MangaDeLote[]>().notNull().default([]),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => ({
    competitionNumero: unique("lotes_competition_id_numero_key").on(table.competitionId, table.numero),
    competitionIdx: index("lotes_competition_id_idx").on(table.competitionId),
  })
);

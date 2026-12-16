import { integer, pgTable, primaryKey, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { competitions } from "./competitions";
import { participantes } from "./domain";

/** Plica aceptada por el pescador en una manga, con la huella de sus capturas. */
export const plicaAceptaciones = pgTable(
  "plica_aceptaciones",
  {
    competitionId: uuid("competition_id")
      .notNull()
      .references(() => competitions.id, { onDelete: "cascade" }),
    pescadorId: uuid("pescador_id")
      .notNull()
      .references(() => participantes.id, { onDelete: "cascade" }),
    manga: integer("manga").notNull(),
    huella: text("huella").notNull(),
    aceptadaAt: timestamp("aceptada_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => ({
    pk: primaryKey({ columns: [table.competitionId, table.pescadorId, table.manga] }),
  })
);

/** Plica finalizada por el controlador en una manga (ya no admite más capturas). */
export const plicaFinalizaciones = pgTable(
  "plica_finalizaciones",
  {
    competitionId: uuid("competition_id")
      .notNull()
      .references(() => competitions.id, { onDelete: "cascade" }),
    pescadorId: uuid("pescador_id")
      .notNull()
      .references(() => participantes.id, { onDelete: "cascade" }),
    manga: integer("manga").notNull(),
    controladorId: uuid("controlador_id").references(() => participantes.id, { onDelete: "set null" }),
    finalizadaAt: timestamp("finalizada_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => ({
    pk: primaryKey({ columns: [table.competitionId, table.pescadorId, table.manga] }),
  })
);

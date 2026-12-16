import { index, pgTable, primaryKey, timestamp, uuid } from "drizzle-orm/pg-core";
import { competitions } from "./competitions";
import { users } from "./users";

/** Admins asignados a cada competición (un admin solo ve las suyas). */
export const competitionAdmins = pgTable(
  "competition_admins",
  {
    competitionId: uuid("competition_id")
      .notNull()
      .references(() => competitions.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => ({
    pk: primaryKey({ columns: [table.competitionId, table.userId] }),
    userIdx: index("competition_admins_user_id_idx").on(table.userId),
  })
);

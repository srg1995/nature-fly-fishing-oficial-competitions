import {
  pgTable,
  uuid,
  varchar,
  timestamp,
  pgEnum,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";

export const userRoleEnum = pgEnum("user_role", [
  "super_admin",
  "admin",
  "organizador",
  "juez",
]);

/**
 * 'organizador' y 'juez' quedan en el enum de la base de datos solo por
 * compatibilidad (la migración 0006 los convierte en 'admin'). Los roles
 * en uso son 'super_admin' y 'admin'; los pescadores entran con cuentas
 * propias de cada competición (tabla participantes).
 */
export const users = pgTable("users", {
  id: uuid("id")
    .primaryKey()
    .default(sql`gen_random_uuid()`),
  email: varchar("email", { length: 255 }).notNull().unique(),
  nombre: varchar("nombre", { length: 255 }).notNull(),
  passwordHash: varchar("password_hash", { length: 255 }).notNull(),
  rol: userRoleEnum("rol").notNull().default("admin"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

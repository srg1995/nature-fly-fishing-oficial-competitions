/**
 * Datos de prueba para ver los roles: un superadmin, dos admins y pescadores.
 * Se puede ejecutar varias veces: actualiza lo que ya existe.
 *
 *   bun db:seed:roles
 *
 * Requiere haber aplicado las migraciones (bun db:migrate) y
 * POSTGRES_URL_NON_POOLING o POSTGRES_URL en .env.local.
 * No se ejecuta contra el entorno de producción de Vercel.
 */

import { config } from "dotenv";
import postgres from "postgres";
import bcrypt from "bcryptjs";

config({ path: ".env.local" });

if (process.env.VERCEL_ENV === "production") {
  console.error("❌ No se cargan datos de prueba en producción.");
  process.exit(1);
}

const connectionString =
  process.env.POSTGRES_URL_NON_POOLING ?? process.env.POSTGRES_URL ?? "";
if (!connectionString) {
  console.error("❌ Falta POSTGRES_URL_NON_POOLING o POSTGRES_URL en .env.local");
  process.exit(1);
}

const STAFF = [
  { email: "superadmin@prueba.es", nombre: "Superadmin de prueba", password: "super1234", rol: "super_admin" },
  { email: "admin@prueba.es", nombre: "Admin de prueba", password: "admin1234", rol: "admin" },
  { email: "admin2@prueba.es", nombre: "Admin sin competiciones", password: "admin1234", rol: "admin" },
];

const COMPETICIONES = [
  { slug: "competicion-de-prueba-roles", codigo: "prue", nombre: "Competición de prueba", edicion: "I" },
  { slug: "otra-competicion-de-prueba", codigo: "otra", nombre: "Otra competición de prueba", edicion: "I" },
];

const PESCADORES = [
  { plica: "1", nombre: "Ana Pescadora", club: "Club Río Porma" },
  { plica: "2", nombre: "Luis Lance", club: "Club Río Porma" },
  { plica: "3", nombre: "Eva Mosca", club: "Club Esla" },
  { plica: "4", nombre: "Pablo Trucha", club: "Club Esla" },
  { plica: "5", nombre: "Marta Ninfa", club: "Club Cares" },
  { plica: "6", nombre: "Jorge Seca", club: "Club Cares" },
];

const sql = postgres(connectionString, { max: 1 });

async function main() {
  const hoy = new Date().toISOString().slice(0, 10);

  const userIds = {};
  for (const u of STAFF) {
    const hash = await bcrypt.hash(u.password, 10);
    const [row] = await sql`
      INSERT INTO users (email, nombre, password_hash, rol)
      VALUES (${u.email}, ${u.nombre}, ${hash}, ${u.rol})
      ON CONFLICT (email) DO UPDATE
        SET nombre = EXCLUDED.nombre, password_hash = EXCLUDED.password_hash, rol = EXCLUDED.rol
      RETURNING id
    `;
    userIds[u.email] = row.id;
  }

  const compIds = {};
  for (const c of COMPETICIONES) {
    const [row] = await sql`
      INSERT INTO competitions (slug, codigo_acceso, nombre, edicion, nivel, estado, fecha_inicio, fecha_fin, lugar, total_mangas)
      VALUES (${c.slug}, ${c.codigo}, ${c.nombre}, ${c.edicion}, 'nacional', 'en_curso', ${hoy}, ${hoy}, 'Río de prueba', 4)
      ON CONFLICT (slug) DO UPDATE SET estado = 'en_curso', codigo_acceso = EXCLUDED.codigo_acceso
      RETURNING id
    `;
    compIds[c.slug] = row.id;
  }

  // Solo admin@prueba.es gestiona la competición de prueba; la otra no la ve.
  await sql`
    INSERT INTO competition_admins (competition_id, user_id)
    VALUES (${compIds["competicion-de-prueba-roles"]}, ${userIds["admin@prueba.es"]})
    ON CONFLICT DO NOTHING
  `;

  const pescadores = [];
  for (const p of PESCADORES) {
    const usuario = `prue-${p.plica.padStart(3, "0")}`;
    const password = `trucha${p.plica}`;
    const hash = await bcrypt.hash(password, 8);
    await sql`
      INSERT INTO participantes (competition_id, nombre, plica, club, usuario, password_hash, credenciales_at)
      VALUES (${compIds["competicion-de-prueba-roles"]}, ${p.nombre}, ${p.plica}, ${p.club}, ${usuario}, ${hash}, NOW())
      ON CONFLICT (usuario) DO UPDATE
        SET nombre = EXCLUDED.nombre, password_hash = EXCLUDED.password_hash, credenciales_at = NOW()
    `;
    pescadores.push({ usuario, password, nombre: p.nombre });
  }

  console.log("\n✅ Datos de prueba listos. Accesos:\n");
  for (const u of STAFF) console.log(`  ${u.rol.padEnd(12)} ${u.email.padEnd(24)} ${u.password}`);
  for (const p of pescadores) console.log(`  ${"pescador".padEnd(12)} ${p.usuario.padEnd(24)} ${p.password}   (${p.nombre})`);
  console.log("");
}

main()
  .catch((err) => {
    console.error("❌ Error al cargar los datos de prueba:", err);
    process.exitCode = 1;
  })
  .finally(() => sql.end({ timeout: 5 }));

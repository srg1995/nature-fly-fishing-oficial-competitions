/**
 * Datos de prueba para ver los roles: un superadmin, dos admins y pescadores.
 * Los seis pescadores tienen lote (por parejas: uno pesca y el otro le
 * controla) y las mangas 1 y 2 quedan pescadas, finalizadas y aceptadas.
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
  // capturas: medidas (cm) de la manga que pesca entre la 1 y la 2.
  { plica: "1", nombre: "Ana", apellidos: "Pescadora Ruiz", nacimiento: "1985-03-07", provincia: "León", ac: true,
    capturas: [36, 33, 31, 28, 25, 22, 21, 20, 17, 15] },
  { plica: "2", nombre: "Luis", apellidos: "Lance García", nacimiento: "1979-11-21", provincia: "León",
    capturas: [32, 29, 26, 23, 21, 18] },
  { plica: "3", nombre: "Eva", apellidos: "Mosca Martín", nacimiento: "1992-06-02", provincia: "Asturias", ac: true,
    capturas: [42, 34, 30, 27, 24, 20, 16, 14] },
  { plica: "4", nombre: "Pablo", apellidos: "Trucha López", nacimiento: "1988-01-15", provincia: "Madrid",
    capturas: [30, 25, 22, 19, 18] },
  { plica: "5", nombre: "Marta", apellidos: "Ninfa Sanz", nacimiento: "1995-09-30", provincia: null,
    capturas: [28, 23, 21, 17] },
  { plica: "6", nombre: "Jorge", apellidos: "Seca Díaz", nacimiento: "1970-04-12", provincia: null,
    capturas: [35, 31, 26, 24, 22, 20, 19] },
];

/** DNI inventado pero con letra de control válida. */
function dniDePrueba(n) {
  const numero = 10000000 + n;
  return `${numero}${"TRWAGMYFPDXBNJZSQVHLCKE"[numero % 23]}`;
}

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

  // Quita los pescadores de prueba con el formato de usuario antiguo (prue-001…).
  await sql`DELETE FROM participantes WHERE usuario LIKE 'prue-%'`;

  const pescadores = [];
  for (const p of PESCADORES) {
    // Mismo formato que la app (nombre y un identificador), pero fijo para poder documentarlo.
    const usuario = `${p.nombre.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()}-${1000 + Number(p.plica)}`;
    const password = `trucha${p.plica}`;
    const hash = await bcrypt.hash(password, 8);
    await sql`
      INSERT INTO participantes (
        competition_id, nombre, apellidos, dni, numero_licencia, numero_federativa, fecha_nacimiento,
        provincia_id, plica, usuario, password_hash, password_visible, credenciales_at
      )
      VALUES (
        ${compIds["competicion-de-prueba-roles"]}, ${p.nombre}, ${p.apellidos}, ${dniDePrueba(Number(p.plica))},
        ${`LIC-${p.plica}`}, ${`FED-${p.plica}`}, ${p.nacimiento},
        (SELECT id FROM provincias WHERE nombre = ${p.provincia}), ${p.plica}, ${usuario}, ${hash}, ${password}, NOW()
      )
      ON CONFLICT (usuario) DO UPDATE
        SET nombre = EXCLUDED.nombre, apellidos = EXCLUDED.apellidos, dni = EXCLUDED.dni,
            numero_licencia = EXCLUDED.numero_licencia, numero_federativa = EXCLUDED.numero_federativa,
            fecha_nacimiento = EXCLUDED.fecha_nacimiento, provincia_id = EXCLUDED.provincia_id,
            password_hash = EXCLUDED.password_hash, password_visible = EXCLUDED.password_visible,
            credenciales_at = NOW()
    `;
    pescadores.push({ usuario, password, nombre: `${p.nombre} ${p.apellidos}` });
  }

  // ── Lotes y mangas 1 y 2 ya pescadas ───────────────────────────────────────
  // Tres parejas (Ana-Luis, Eva-Pablo, Marta-Jorge) que comparten tramo en cada
  // manga y se turnan: en las impares pesca el primero y le controla el
  // segundo; en las pares, al revés. El lote de cada uno es su nº de plica.
  const compPrueba = compIds["competicion-de-prueba-roles"];
  const MANGAS = 4;
  const PAREJAS = 3;
  const lote = (pareja, pescaEnImpares) =>
    Array.from({ length: MANGAS }, (_, i) => ({
      manga: i + 1,
      tramo: String(i * PAREJAS + pareja + 1),
      rol: (i % 2 === 0) === pescaEnImpares ? "pesca" : "control",
    }));
  await sql`UPDATE participantes SET lote_id = NULL WHERE competition_id = ${compPrueba}`;
  for (const p of PESCADORES) {
    const numero = Number(p.plica);
    const mangas = lote(Math.floor((numero - 1) / 2), numero % 2 === 1);
    const [row] = await sql`
      INSERT INTO lotes (competition_id, numero, mangas)
      VALUES (${compPrueba}, ${numero}, ${sql.json(mangas)})
      ON CONFLICT (competition_id, numero) DO UPDATE SET mangas = EXCLUDED.mangas, updated_at = NOW()
      RETURNING id
    `;
    await sql`
      UPDATE participantes SET lote_id = ${row.id}, alta_competicion = ${p.ac ?? false}
      WHERE competition_id = ${compPrueba} AND plica = ${p.plica}
    `;
  }

  // En curso, con las mangas 1 y 2 publicadas. Cada vez que se ejecuta, las
  // plicas de la competición de prueba se vuelven a crear desde cero.
  await sql`
    UPDATE competitions
    SET estado = 'en_curso', total_mangas = ${MANGAS}, minima_longitud = 19, mangas_visibles = 2, mangas_cerradas = 0
    WHERE id = ${compPrueba}
  `;
  await sql`DELETE FROM plica_aceptaciones WHERE competition_id = ${compPrueba}`;
  await sql`DELETE FROM plica_finalizaciones WHERE competition_id = ${compPrueba}`;
  await sql`DELETE FROM catch_records WHERE competition_id = ${compPrueba}`;

  // Plicas de las mangas 1 y 2 como si todo hubiera ido bien: el controlador
  // apuntó las capturas (cm enteros), finalizó la plica y el pescador la aceptó.
  const puntosDe = (cm) => (cm < 19 ? 15 : 100 + cm * 20);
  const participantesPrueba = await sql`
    SELECT id, plica FROM participantes WHERE competition_id = ${compPrueba}
  `;
  const idPorPlica = Object.fromEntries(participantesPrueba.map((r) => [r.plica, r.id]));
  for (const p of PESCADORES) {
    const numero = Number(p.plica);
    const pareja = Math.floor((numero - 1) / 2);
    const manga = numero % 2 === 1 ? 1 : 2;
    const tramo = String((manga - 1) * PAREJAS + pareja + 1);
    const pescadorId = idPorPlica[p.plica];
    const controladorId = idPorPlica[String(numero % 2 === 1 ? numero + 1 : numero - 1)];
    const ids = [];
    for (const [i, cm] of p.capturas.entries()) {
      const hora = `${String(9 + Math.floor(i / 2)).padStart(2, "0")}:${i % 2 ? "40" : "10"}`;
      const [row] = await sql`
        INSERT INTO catch_records
          (competition_id, pescador_id, manga, tramo, rio, longitud_cm, puntos, valida, hora, observaciones)
        VALUES (${compPrueba}, ${pescadorId}, ${manga}, ${tramo}, 'Río de prueba', ${cm}, ${puntosDe(cm)}, true, ${hora}, '')
        RETURNING id
      `;
      ids.push(`${row.id}:${cm.toFixed(1)}:1`);
    }
    // Misma huella que calcula la app (src/lib/plica-pescador.ts).
    const huella = ids.length === 0 ? "vacia" : ids.sort().join("|");
    await sql`
      INSERT INTO plica_finalizaciones (competition_id, pescador_id, manga, controlador_id)
      VALUES (${compPrueba}, ${pescadorId}, ${manga}, ${controladorId})
    `;
    await sql`
      INSERT INTO plica_aceptaciones (competition_id, pescador_id, manga, huella)
      VALUES (${compPrueba}, ${pescadorId}, ${manga}, ${huella})
    `;
  }

  console.log("\n✅ Datos de prueba listos. Accesos:\n");
  for (const u of STAFF) console.log(`  ${u.rol.padEnd(12)} ${u.email.padEnd(24)} ${u.password}`);
  for (const p of pescadores) console.log(`  ${"pescador".padEnd(12)} ${p.usuario.padEnd(24)} ${p.password}   (${p.nombre})`);
  console.log("\n  Mangas 1 y 2 rellenas, finalizadas y aceptadas. Parejas: Ana-Luis, Eva-Pablo, Marta-Jorge");
  console.log("  (en las impares pesca el primero; en las pares, el segundo).");
  console.log("");
}

main()
  .catch((err) => {
    console.error("❌ Error al cargar los datos de prueba:", err);
    process.exitCode = 1;
  })
  .finally(() => sql.end({ timeout: 5 }));

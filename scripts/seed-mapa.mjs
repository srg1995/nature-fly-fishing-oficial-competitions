/**
 * Competición simulada para probar el mapa de tramos: «Provincial Veteranos
 * (simulación)», con los 18 tramos y aparcamientos del mapa de ejemplo del
 * Órbigo, 36 pescadores inventados y su sorteo (4 mangas, las 2 primeras
 * publicadas).
 *
 *   bun db:seed:mapa                 # base de datos local
 *   bun db:seed:mapa --confirmar     # base de datos remota de desarrollo
 *
 * Cada vez que se ejecuta borra esa competición simulada y la crea de nuevo;
 * no toca ninguna otra. Requiere las migraciones aplicadas (bun db:migrate).
 */

import { config } from "dotenv";
import postgres from "postgres";
import bcrypt from "bcryptjs";

config({ path: ".env.local" });

const connectionString = process.env.POSTGRES_URL_NON_POOLING ?? process.env.POSTGRES_URL ?? "";
if (process.env.VERCEL_ENV === "production") {
  console.error("❌ No se cargan datos de prueba en producción.");
  process.exit(1);
}
if (!connectionString) {
  console.error("❌ Falta POSTGRES_URL_NON_POOLING o POSTGRES_URL en .env.local");
  process.exit(1);
}

// Crea usuarios con contraseñas conocidas: en una base de datos remota hay que confirmarlo.
const { hostname } = new URL(connectionString);
if (!["localhost", "127.0.0.1"].includes(hostname) && !process.argv.includes("--confirmar")) {
  console.error(`⚠️  Se van a crear datos de prueba en ${hostname}.`);
  console.error("   Si es la base de datos de desarrollo, repite el comando con --confirmar.");
  process.exit(1);
}

const SLUG = "provincial-veteranos-simulacion";
const MAPA_URL =
  "https://www.google.com/maps/d/viewer?mid=1ZCzZ5VI0VIY4ng6eyAwDKOAPXi1xYEc&ll=42.52980466781136%2C-5.848362349999987&z=12";

/** [tramo, aparcamiento] de T1 a T18, tal como están marcados en el mapa. */
const PUNTOS = [
  ["42.5907968,-5.8154484", "42.5929011,-5.8151755"],
  ["42.585868,-5.8197804", "42.5862108,-5.8198586"],
  ["42.5821947,-5.8222871", "42.5825016,-5.8224552"],
  ["42.5784067,-5.8250641", "42.5795786,-5.8241772"],
  ["42.5749698,-5.8298473", "42.5768066,-5.8301637"],
  ["42.5698713,-5.829943", "42.5719556,-5.8309469"],
  ["42.5645179,-5.8296479", "42.5669297,-5.8292234"],
  ["42.5617578,-5.8334813", "42.5618882,-5.8335685"],
  ["42.5569925,-5.8355412", "42.5571743,-5.8358377"],
  ["42.5055635,-5.8783086", "42.5062187,-5.8781533"],
  ["42.4992178,-5.8768419", "42.5025566,-5.8777993"],
  ["42.4946552,-5.8806983", "42.4963946,-5.8811359"],
  ["42.4887991,-5.8785438", "42.4904313,-5.8815492"],
  ["42.4821725,-5.8788331", "42.4819973,-5.8795641"],
  ["42.4774606,-5.8797022", "42.4819973,-5.8795641"],
  ["42.4732281,-5.8776135", "42.4754614,-5.8791594"],
  ["42.4685035,-5.8790404", "42.4678041,-5.8792745"],
  // En el mapa este aparcamiento se llama «P 19», pero es el que está junto al T 18.
  ["42.4639608,-5.8779681", "42.4649072,-5.8786039"],
];
const TRAMOS = PUNTOS.map(([tramo, aparcamiento], i) => ({ nombre: `T${i + 1}`, tramo, aparcamiento }));

const NOMBRES = [
  "Antonio", "Manuel", "José", "Francisco", "Ángel", "Julián", "Vicente", "Tomás", "Ramón",
  "Isidro", "Felipe", "Santiago", "Emilio", "Gregorio", "Eusebio", "Lorenzo", "Benito", "Marcelino",
  "Carmen", "Pilar", "Rosa", "Teresa", "Josefa", "Mercedes", "Alfredo", "Domingo", "Esteban",
  "Fermín", "Germán", "Hilario", "Ignacio", "Leandro", "Matías", "Nicolás", "Pascual", "Rufino",
];
const APELLIDOS = ["Ribera", "Vado", "Corriente", "Tabla", "Chorrera", "Remanso", "Pozo", "Presa", "Puente"];
const MANGAS = 4;

/**
 * Tramo de cada manga. En cada una, 18 lotes pescan y 18 controlan, uno de cada
 * por tramo. El desplazamiento distinto hace que cambien de tramo y de pareja.
 */
const SALTO_IMPARES = [0, 5, 9, 14];
const SALTO_PARES = [0, 6, 11, 16];
function mangasDeLote(numero) {
  const impar = numero % 2 === 1;
  const puesto = Math.floor((numero - 1) / 2);
  return Array.from({ length: MANGAS }, (_, i) => ({
    manga: i + 1,
    tramo: TRAMOS[(puesto + (impar ? SALTO_IMPARES : SALTO_PARES)[i]) % TRAMOS.length].nombre,
    rol: (i % 2 === 0) === impar ? "pesca" : "control",
  }));
}

/** DNI inventado pero con letra de control válida. */
function dniDePrueba(n) {
  const numero = 20000000 + n;
  return `${numero}${"TRWAGMYFPDXBNJZSQVHLCKE"[numero % 23]}`;
}

const pescadores = NOMBRES.map((nombre, i) => {
  const n = i + 1;
  return {
    n,
    nombre,
    apellidos: `${APELLIDOS[i % 9]} ${APELLIDOS[(i * 2 + 4) % 9]}`,
    usuario: `${nombre.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()}-${2000 + n}`,
    password: `trucha${n}`,
    nacimiento: `${1948 + (i % 18)}-${String((i % 12) + 1).padStart(2, "0")}-15`,
  };
});

const sql = postgres(connectionString, { max: 1 });

async function main() {
  const hashes = await Promise.all(pescadores.map((p) => bcrypt.hash(p.password, 8)));
  const hoy = new Date().toISOString().slice(0, 10);

  const id = await sql.begin(async (tx) => {
    await tx`DELETE FROM competitions WHERE slug = ${SLUG}`;
    const [comp] = await tx`
      INSERT INTO competitions (
        slug, codigo_acceso, nombre, edicion, nivel, comunidad_autonoma_id, provincia_id, estado,
        fecha_inicio, fecha_fin, lugar, organizador, total_mangas, mangas_visibles, rios, tramos, mapa_url, tramos_mapa
      )
      SELECT ${SLUG}, 'simumapa', 'Provincial Veteranos (simulación)', '2026', 'provincial', p.comunidad_autonoma_id, p.id,
        'en_curso', ${hoy}, ${hoy}, 'Río Órbigo (León)', 'Simulación', ${MANGAS}, 2, ${["Órbigo"]},
        ${TRAMOS.map((t) => t.nombre)}, ${MAPA_URL}, ${tx.json(TRAMOS)}
      FROM provincias p WHERE p.nombre = 'León'
      RETURNING id, provincia_id
    `;
    if (!comp) throw new Error("No está la provincia de León: aplica antes las migraciones (bun db:migrate)");

    await tx`
      INSERT INTO competition_admins (competition_id, user_id)
      SELECT ${comp.id}, id FROM users WHERE email = 'admin@prueba.es'
      ON CONFLICT DO NOTHING
    `;
    for (const [i, p] of pescadores.entries()) {
      const [lote] = await tx`
        INSERT INTO lotes (competition_id, numero, mangas)
        VALUES (${comp.id}, ${p.n}, ${tx.json(mangasDeLote(p.n))})
        RETURNING id
      `;
      await tx`
        INSERT INTO participantes (
          competition_id, nombre, apellidos, dni, numero_licencia, numero_federativa, fecha_nacimiento, provincia_id,
          plica, club, rio, lote_id, usuario, password_hash, password_visible, credenciales_at
        )
        VALUES (
          ${comp.id}, ${p.nombre}, ${p.apellidos}, ${dniDePrueba(p.n)}, ${`SIM-LIC-${p.n}`}, ${`SIM-FED-${p.n}`},
          ${p.nacimiento}, ${comp.provincia_id}, ${String(p.n)}, 'Club de prueba', 'Órbigo', ${lote.id},
          ${p.usuario}, ${hashes[i]}, ${p.password}, NOW()
        )
      `;
    }
    return comp.id;
  });

  console.log(`\n✅ «Provincial Veteranos (simulación)» creada: ${TRAMOS.length} tramos y ${pescadores.length} pescadores.\n`);
  console.log(`  Mapa y tramos  /panel/competiciones/${id}/admin`);
  console.log(`  Sorteo         /panel/competiciones/${id}/lotes`);
  console.log(`  Ficha pública  /competiciones/${SLUG}`);
  console.log("\n  Pescadores (mangas 1 y 2 publicadas):");
  for (const p of pescadores.slice(0, 4)) {
    const [m1, m2] = mangasDeLote(p.n);
    console.log(`    ${p.usuario.padEnd(16)} ${p.password.padEnd(10)} manga 1: ${m1.rol} ${m1.tramo} · manga 2: ${m2.rol} ${m2.tramo}`);
  }
  console.log("    … el resto, en Accesos de pescadores.\n");
}

main()
  .catch((err) => {
    console.error("❌ Error al crear la competición simulada:", err);
    process.exitCode = 1;
  })
  .finally(() => sql.end({ timeout: 5 }));

/**
 * Banderas de las comunidades autónomas (static/banderas/<slug>.png) y su
 * nombre corto para la clasificación. Se busca por el nombre de la comunidad
 * tal y como está en la base de datos («Asturias, Principado de»).
 */

const COMUNIDADES: Record<string, { slug: string; corto: string }> = {
  andalucia: { slug: "andalucia", corto: "Andalucía" },
  aragon: { slug: "aragon", corto: "Aragón" },
  "asturias, principado de": { slug: "asturias", corto: "Asturias" },
  "balears, illes": { slug: "illes-balears", corto: "Illes Balears" },
  canarias: { slug: "canarias", corto: "Canarias" },
  cantabria: { slug: "cantabria", corto: "Cantabria" },
  "castilla y leon": { slug: "castilla-y-leon", corto: "Castilla y León" },
  "castilla-la mancha": { slug: "castilla-la-mancha", corto: "Castilla-La Mancha" },
  cataluna: { slug: "cataluna", corto: "Cataluña" },
  "comunitat valenciana": { slug: "comunitat-valenciana", corto: "C. Valenciana" },
  extremadura: { slug: "extremadura", corto: "Extremadura" },
  galicia: { slug: "galicia", corto: "Galicia" },
  "madrid, comunidad de": { slug: "madrid", corto: "Madrid" },
  "murcia, region de": { slug: "murcia", corto: "Murcia" },
  "navarra, comunidad foral de": { slug: "navarra", corto: "Navarra" },
  "pais vasco": { slug: "pais-vasco", corto: "País Vasco" },
  "rioja, la": { slug: "la-rioja", corto: "La Rioja" },
  ceuta: { slug: "ceuta", corto: "Ceuta" },
  melilla: { slug: "melilla", corto: "Melilla" },
};

function clave(nombre: string): string {
  return nombre.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ").trim();
}

/** Ruta de la bandera de la comunidad, o null si no la hay. */
export function banderaDeComunidad(comunidad: string | null | undefined): string | null {
  const c = comunidad ? COMUNIDADES[clave(comunidad)] : undefined;
  return c ? `/banderas/${c.slug}.png` : null;
}

/** «Asturias, Principado de» → «Asturias». Si no la conoce, la deja como está. */
export function nombreCortoComunidad(comunidad: string): string {
  return COMUNIDADES[clave(comunidad)]?.corto ?? comunidad;
}

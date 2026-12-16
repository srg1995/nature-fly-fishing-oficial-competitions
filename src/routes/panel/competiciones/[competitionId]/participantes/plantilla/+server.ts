import { plantillaParticipantes } from "$lib/excel";
import { error } from "@sveltejs/kit";

/** Plantilla de Excel para importar participantes. */
export const GET = async ({ locals }) => {
  const session = locals.session;
  if (!session || (session.rol !== "admin" && session.rol !== "super_admin")) {
    throw error(403, "Permisos insuficientes");
  }
  return new Response(new Uint8Array(plantillaParticipantes()), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": 'attachment; filename="plantilla-participantes.xlsx"',
    },
  });
};

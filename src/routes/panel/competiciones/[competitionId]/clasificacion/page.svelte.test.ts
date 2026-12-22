import { describe, expect, it } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-svelte";
import Page from "./+page.svelte";
import type { PageData } from "./$types";

const fila = (id: string, posicion: number, titular: boolean) => ({
  posicion,
  pescadorId: id,
  nombre: `Pescador ${id}`,
  plica: id,
  altaCompeticion: false,
  titular,
  comunidad: "Galicia",
  territorio: "Galicia",
  bandera: null,
  sumaPuestos: 0,
  mejorPuesto: null,
  capturas: 0,
  puntos: 0,
  mayor: 0,
  mangas: [],
});

const base = {
  competitionId: "c1",
  competition: { nombre: "Campeonato", edicion: "" },
  filas: [fila("1", 1, false), fila("2", 2, true)],
};

describe("Clasificación", () => {
  it("sin nacional no hay pestañas", async () => {
    render(Page, { data: { ...base, porComunidad: null } as unknown as PageData });
    expect(document.querySelector("#panel-individual")?.textContent).toContain("Pescador 1");
    expect(page.getByRole("tab").elements()).toHaveLength(0);
  });

  it("en nacional muestra la clasificación por comunidad con los no titulares en gris", async () => {
    const porComunidad = [
      { posicion: 1, comunidad: "Galicia", bandera: null, suma: 17, titulares: 1, pescadores: [fila("2", 2, true), fila("1", 1, false)] },
    ];
    render(Page, { data: { ...base, porComunidad } as unknown as PageData });
    await page.getByRole("tab", { name: "Por comunidad autónoma" }).click();
    await expect.element(page.getByRole("tab", { name: "Por comunidad autónoma" })).toHaveAttribute("aria-selected", "true");
    const grises = document.querySelectorAll('#panel-comunidad tr[data-titular="false"]');
    expect(grises).toHaveLength(1);
    expect(grises[0].className).toContain("opacity-50");
    expect(grises[0].textContent).toContain("no puntúa");
    await expect.element(page.getByRole("button", { name: "PDF por comunidad" })).toBeInTheDocument();
  });
});

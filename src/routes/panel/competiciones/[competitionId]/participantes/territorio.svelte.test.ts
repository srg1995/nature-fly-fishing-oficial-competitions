import { describe, expect, it } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-svelte";
import Page from "./+page.svelte";
import type { PageData } from "./$types";

const base = {
  rol: "admin",
  provincias: [{ id: 1, nombre: "Salamanca", comunidadAutonomaId: 7 }],
  comunidades: [{ id: 7, nombre: "Castilla y León" }],
  participantes: [
    {
      id: "p1",
      plica: "1",
      nombre: "Ana",
      apellidos: "Pérez",
      dni: "12345678Z",
      fechaNacimiento: "1990-05-01",
      provinciaId: null,
      comunidadAutonomaId: 7,
      provincia: null,
      comunidadAutonoma: "Castilla y León",
      altaCompeticion: false,
    },
  ],
};

const conNivel = (nivel: string) => ({ ...base, nivel }) as unknown as PageData;

describe("Participantes: provincia o comunidad según el nivel", () => {
  it("en provincial pide la provincia y deduce la comunidad", async () => {
    render(Page, { data: conNivel("provincial"), form: null });
    await expect.element(page.getByLabelText(/^Provincia/)).toBeInTheDocument();
    const cabeceras = () => [...document.querySelectorAll("th")].map((th) => th.textContent?.trim());
    expect(cabeceras()).toContain("Provincia");
    expect(document.querySelector('select[name="comunidadAutonomaId"]')).toBeNull();
  });

  it("en nacional pide la comunidad, obligatoria, y no la provincia", async () => {
    render(Page, { data: conNivel("nacional"), form: null });
    const comunidad = page.getByLabelText(/^Comunidad autónoma/);
    await expect.element(comunidad).toBeRequired();
    expect(document.querySelector('select[name="provinciaId"]')).toBeNull();
    expect([...document.querySelectorAll("th")].map((th) => th.textContent?.trim())).not.toContain("Provincia");
  });

  it("en open la comunidad es opcional", async () => {
    render(Page, { data: conNivel("open"), form: null });
    await expect.element(page.getByLabelText(/^Comunidad autónoma/)).not.toBeRequired();
    await expect.element(page.getByText("(opcional)")).toBeInTheDocument();
  });

  it("al editar en nacional muestra el desplegable de comunidad", async () => {
    render(Page, { data: conNivel("nacional"), form: null });
    await page.getByRole("button", { name: "Editar" }).click();
    await expect.element(page.getByRole("combobox", { name: "Comunidad autónoma" }).last()).toHaveValue("7");
  });
});

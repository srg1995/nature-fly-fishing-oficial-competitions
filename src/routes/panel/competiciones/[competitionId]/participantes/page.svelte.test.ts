import { describe, expect, it } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-svelte";
import Page from "./+page.svelte";
import type { PageData } from "./$types";

const data = {
  rol: "admin",
  provincias: [
    { id: 1, nombre: "Salamanca", comunidadAutonomaId: 7 },
    { id: 2, nombre: "Madrid", comunidadAutonomaId: 13 },
  ],
  comunidades: [
    { id: 7, nombre: "Castilla y León" },
    { id: 13, nombre: "Comunidad de Madrid" },
  ],
  participantes: [
    {
      id: "p1",
      plica: "1",
      nombre: "Ana",
      apellidos: "Pérez",
      dni: "12345678Z",
      numeroLicencia: "L1",
      numeroFederativa: "F1",
      fechaNacimiento: "1990-05-01",
      provinciaId: 1,
      provincia: "Salamanca",
      comunidadAutonoma: "Castilla y León",
      usuario: "ana1234",
      password: "secreta",
      altaCompeticion: false,
    },
  ],
} as unknown as PageData;

describe("Participantes", () => {
  it("separa el alta manual y la importación en pestañas", async () => {
    render(Page, { data, form: null });
    const anadir = page.getByRole("tab", { name: "Añadir participante" });
    const importar = page.getByRole("tab", { name: "Importar participantes" });

    await expect.element(anadir).toHaveAttribute("aria-selected", "true");
    await expect.element(page.getByLabelText("Pescador de alta competición (AC)")).toBeVisible();
    await expect.element(page.getByLabelText("Archivo")).not.toBeVisible();

    await importar.click();
    await expect.element(importar).toHaveAttribute("aria-selected", "true");
    await expect.element(page.getByLabelText("Archivo")).toBeVisible();
    await expect.element(page.getByRole("link", { name: "Descargar plantilla" })).toBeVisible();
    await expect.element(page.getByLabelText("Nombre", { exact: true })).not.toBeVisible();
  });

  it("edita un participante en la propia tabla", async () => {
    render(Page, { data, form: null });
    await page.getByRole("button", { name: "Editar" }).click();

    const fila = page.getByRole("row").filter({ hasText: "ana1234" });
    await expect.element(fila.getByLabelText("Nombre")).toHaveValue("Ana");
    await expect.element(fila.getByLabelText("DNI / NIE")).toHaveValue("12345678Z");
    await expect.element(fila.getByLabelText("Fecha de nacimiento")).toHaveValue("1990-05-01");

    await fila.getByLabelText("Provincia").selectOptions("Madrid");
    await expect.element(fila.getByText("Comunidad de Madrid")).toBeVisible();
    await expect.element(fila.getByRole("button", { name: "Guardar" })).toBeVisible();

    await fila.getByRole("button", { name: "Cancelar" }).click();
    await expect.element(page.getByRole("button", { name: "Editar" })).toBeVisible();
    await expect.element(page.getByRole("button", { name: "Guardar" })).not.toBeInTheDocument();
  });

  it("muestra la tabla sin edición a quien no gestiona", async () => {
    render(Page, { data: { ...data, rol: "juez" } as PageData, form: null });
    await expect.element(page.getByText("Ana", { exact: true })).toBeVisible();
    await expect.element(page.getByRole("button", { name: "Editar" })).not.toBeInTheDocument();
    await expect.element(page.getByRole("tab", { name: "Añadir participante" })).not.toBeInTheDocument();
  });
});

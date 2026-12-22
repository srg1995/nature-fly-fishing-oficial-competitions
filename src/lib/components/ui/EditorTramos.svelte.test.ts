import { describe, expect, it } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-svelte";
import EditorTramos from "./EditorTramos.svelte";

describe("EditorTramos", () => {
  it("añade varios tramos de una vez sin repetir y los quita", async () => {
    render(EditorTramos, { tramos: [{ nombre: "T1", tramo: null, aparcamiento: null }] });
    await page.getByLabelText("Añadir tramos (separados por coma)").fill("t1, T2, T3");
    await page.getByRole("button", { name: "Añadir", exact: true }).click();
    expect(page.getByLabelText("Nombre").elements()).toHaveLength(3);
    await page.getByRole("button", { name: "Quitar el tramo T2" }).click();
    expect(page.getByLabelText("Nombre").elements().map((e) => (e as HTMLInputElement).value)).toEqual(["T1", "T3"]);
  });

  it("avisa al momento de un punto o un mapa que no valen", async () => {
    render(EditorTramos, { tramos: [{ nombre: "T1", tramo: null, aparcamiento: null }] });
    const aparcamiento = page.getByLabelText("Aparcamiento");
    await aparcamiento.fill("junto al puente");
    await expect.element(page.getByText(/Pega un enlace de Google Maps/)).toBeVisible();
    await aparcamiento.fill("42.5298, -5.8483");
    await expect.element(aparcamiento).toHaveAttribute("aria-invalid", "false");
    await page.getByLabelText(/Mapa de la competición/).fill("https://malo.com");
    await expect.element(page.getByText("El mapa tiene que ser un enlace de Google Maps")).toBeVisible();
  });
});

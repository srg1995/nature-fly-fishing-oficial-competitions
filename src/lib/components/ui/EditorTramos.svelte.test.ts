import { afterEach, describe, expect, it, vi } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-svelte";
import EditorTramos from "./EditorTramos.svelte";

describe("EditorTramos", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("rellena los tramos desde el mapa y dice lo que falta", async () => {
    vi.stubGlobal("fetch", async () =>
      Response.json({ data: [{ nombre: "T1", tramo: "42.5,-5.8", aparcamiento: null }] })
    );
    render(EditorTramos, {
      mapaUrl: "https://www.google.com/maps/d/viewer?mid=abc",
      tramos: [{ nombre: "1", tramo: null, aparcamiento: null }],
    });
    await page.getByRole("button", { name: /Volver a leer/ }).click();
    await expect.element(page.getByLabelText("Punto del tramo")).toHaveValue("42.5,-5.8");
    await expect.element(page.getByText(/Sin aparcamiento: 1\./)).toBeVisible();
  });

  it("al pegar un mapa cambia los tramos por los suyos, también si es el mismo enlace", async () => {
    const pedir = vi.fn(async () =>
      Response.json({ data: [{ nombre: "T1", tramo: "42.5,-5.8", aparcamiento: "42.6,-5.9" }] })
    );
    vi.stubGlobal("fetch", pedir);
    const mapaUrl = "https://www.google.com/maps/d/viewer?mid=abc";
    render(EditorTramos, { mapaUrl, tramos: [{ nombre: "T7", tramo: "40,-4", aparcamiento: null }] });
    await page.getByLabelText(/Notas/).fill("Camino cortado");
    await expect.element(page.getByLabelText(/Notas/)).toHaveValue("Camino cortado");
    await page.getByLabelText(/Mapa de la competición/).fill(mapaUrl);
    await expect.element(page.getByLabelText("Aparcamiento")).toHaveValue("42.6,-5.9");
    expect(page.getByLabelText("Nombre").elements().map((e) => (e as HTMLInputElement).value)).toEqual(["T1"]);
    expect(pedir).toHaveBeenCalledTimes(1);
  });

  it("si el mapa no se puede leer, avisa y no toca los tramos", async () => {
    vi.stubGlobal("fetch", async () => Response.json({ error: "Mapa privado" }, { status: 502 }));
    render(EditorTramos, { tramos: [{ nombre: "T7", tramo: "40,-4", aparcamiento: null }] });
    await page.getByLabelText(/Mapa de la competición/).fill("https://www.google.com/maps/d/viewer?mid=abc");
    await expect.element(page.getByText("Mapa privado")).toBeVisible();
    await expect.element(page.getByLabelText("Nombre")).toHaveValue("T7");
  });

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

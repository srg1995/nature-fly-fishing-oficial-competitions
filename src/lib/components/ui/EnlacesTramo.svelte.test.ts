import { describe, expect, it } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-svelte";
import EnlacesTramo from "./EnlacesTramo.svelte";

describe("EnlacesTramo", () => {
  it("abre la ruta al aparcamiento y el punto del tramo", async () => {
    render(EnlacesTramo, { tramo: { nombre: "T1", aparcamiento: "42.5,-5.8", tramo: "42.6,-5.9" } });
    await expect
      .element(page.getByRole("link", { name: /Cómo llegar al aparcamiento/ }))
      .toHaveAttribute("href", "https://www.google.com/maps/dir/?api=1&destination=42.5%2C-5.8");
    await expect.element(page.getByRole("link", { name: /Ver tramo/ })).toHaveAttribute("href", expect.stringContaining("query=42.6"));
  });

  it("con mapa de la competición, el aparcamiento y el tramo se abren en ese mapa y la ruta va aparte", async () => {
    render(EnlacesTramo, {
      tramo: { nombre: "T1", aparcamiento: "42.5,-5.8", tramo: "42.6,-5.9" },
      mapaUrl: "https://www.google.com/maps/d/viewer?mid=abc",
    });
    await expect
      .element(page.getByRole("link", { name: /Cómo llegar al aparcamiento/ }))
      .toHaveAttribute("href", "https://www.google.com/maps/d/viewer?mid=abc&ll=42.5%2C-5.8&z=16");
    await expect
      .element(page.getByRole("link", { name: /Ruta en coche/ }))
      .toHaveAttribute("href", "https://www.google.com/maps/dir/?api=1&destination=42.5%2C-5.8");
    await expect
      .element(page.getByRole("link", { name: /Ver tramo/ }))
      .toHaveAttribute("href", "https://www.google.com/maps/d/viewer?mid=abc&ll=42.6%2C-5.9&z=16");
  });

  it("enseña las notas encima de los botones", async () => {
    render(EnlacesTramo, {
      tramo: { nombre: "T1", aparcamiento: "42.5,-5.8", tramo: null, notas: "Camino cortado" },
    });
    const nota = page.getByText(/Camino cortado/);
    await expect.element(nota).toBeVisible();
    const boton = page.getByRole("link").element();
    expect(nota.element().compareDocumentPosition(boton) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("solo enseña los enlaces que hay", () => {
    render(EnlacesTramo, { tramo: { nombre: "T1", aparcamiento: null, tramo: "42.6,-5.9" } });
    expect(page.getByRole("link").elements()).toHaveLength(1);
  });
});

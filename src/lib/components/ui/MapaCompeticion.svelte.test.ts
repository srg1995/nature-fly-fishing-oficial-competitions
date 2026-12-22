import { describe, expect, it } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-svelte";
import MapaCompeticion from "./MapaCompeticion.svelte";

describe("MapaCompeticion", () => {
  it("si el enlace no es de My Maps, solo enseña el enlace", async () => {
    const { container } = await render(MapaCompeticion, { mapaUrl: "https://maps.app.goo.gl/AbCd", nombre: "Prueba" });
    await expect.element(page.getByRole("link")).toHaveAttribute("href", "https://maps.app.goo.gl/AbCd");
    expect(container.querySelector("iframe")).toBeNull();
  });
});

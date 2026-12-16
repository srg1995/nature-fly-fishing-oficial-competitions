import { describe, expect, it } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-svelte";
import PasswordOculta from "./PasswordOculta.svelte";

describe("PasswordOculta", () => {
  it("oculta la contraseña hasta pulsar el ojo, y la vuelve a ocultar", async () => {
    render(PasswordOculta, { password: "ab3k9x", etiqueta: "contraseña de Ana" });
    await expect.element(page.getByText("ab3k9x")).not.toBeInTheDocument();

    await page.getByRole("button", { name: "Mostrar contraseña de Ana" }).click();
    await expect.element(page.getByText("ab3k9x")).toBeInTheDocument();

    await page.getByRole("button", { name: "Ocultar contraseña de Ana" }).click();
    await expect.element(page.getByText("ab3k9x")).not.toBeInTheDocument();
  });

  it("muestra un guion si no hay contraseña", async () => {
    render(PasswordOculta, { password: null });
    await expect.element(page.getByText("—")).toBeInTheDocument();
    await expect.element(page.getByRole("button")).not.toBeInTheDocument();
  });
});

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-svelte";
import Page from "./+page.svelte";
import type { PageData } from "./$types";

const COMP = "c0000000-0000-4000-8000-000000000000";
const PESCADOR = "p0000000-0000-4000-8000-000000000001";

const data = {
  competition: { id: COMP, totalMangas: 3 },
  participantes: [{ id: PESCADOR, nombre: "Ana Pérez", plica: "007", club: "Club Tormes", tramo: "T1", rio: "Tormes" }],
} as unknown as PageData;

describe("Plica en el río", () => {
  let fetchMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    localStorage.clear();
    fetchMock = vi.fn(async (_url: string, init: RequestInit) => {
      const body = JSON.parse(String(init.body)) as { capturas: { uid: string }[] };
      return Response.json({ data: { sincronizadas: body.capturas.map((c) => c.uid), nuevas: body.capturas.length } });
    });
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => vi.unstubAllGlobals());

  it("apunta una captura con el teclado y la envía", async () => {
    render(Page, { data });
    await page.getByLabelText("Nº de plica").fill("7");
    await expect.element(page.getByText("Ana Pérez")).toBeVisible();
    await page.getByRole("button", { name: "Empezar plica" }).click();

    for (const t of ["2", "3", "Coma decimal", "5"]) {
      await page.getByRole("button", { name: t, exact: true }).click();
    }
    await page.getByRole("button", { name: /Añadir captura · 570 pts/ }).click();

    await expect.element(page.getByText("23,5 cm")).toBeVisible();
    await expect.element(page.getByText("✓ enviada")).toBeVisible();
    expect(fetchMock).toHaveBeenCalledWith(`/api/competiciones/${COMP}/plica-rio`, expect.anything());
    const guardada = JSON.parse(localStorage.getItem(`plica-rio:${COMP}:capturas`) ?? "[]");
    expect(guardada).toHaveLength(1);
  });

  it("guarda la captura en el móvil si falla el envío", async () => {
    fetchMock.mockRejectedValue(new TypeError("sin red"));
    render(Page, { data });
    await page.getByLabelText("Nº de plica").fill("007");
    await page.getByRole("button", { name: "Empezar plica" }).click();
    await page.getByRole("button", { name: "3", exact: true }).click();
    await page.getByRole("button", { name: "0", exact: true }).click();
    await page.getByRole("button", { name: /Añadir captura/ }).click();
    await expect.element(page.getByText("⏳ pendiente")).toBeVisible();
    await expect.element(page.getByText(/1 pendiente de enviar/)).toBeVisible();
  });
});

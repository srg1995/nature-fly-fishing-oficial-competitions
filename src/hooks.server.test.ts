import type { RequestEvent } from "@sveltejs/kit";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AUTH_COOKIE, signToken } from "$lib/auth-server";
import type { SessionRole } from "@/types";

const MIA = "11111111-1111-4111-8111-111111111111";
const AJENA = "22222222-2222-4222-8222-222222222222";

const estadoPescador = {
  valor: null as null | { competitionId: string; credencialesAt: Date | null; estadoCompeticion: string },
};

vi.mock("$lib/queries/acceso", () => ({
  esAdminDeCompeticion: async (_userId: string, competitionId: string) => competitionId === MIA,
  getEstadoAccesoPescador: async () => estadoPescador.valor,
}));

const { handle } = await import("./hooks.server");

beforeEach(() => {
  estadoPescador.valor = {
    competitionId: MIA,
    credencialesAt: new Date(Date.now() - 60_000),
    estadoCompeticion: "en_curso",
  };
});

async function run(path: string, rol?: SessionRole) {
  const token = rol
    ? await signToken({
        sub: "u",
        email: "a@b.es",
        nombre: "A",
        rol,
        ...(rol === "pescador" ? { competitionId: MIA } : {}),
      })
    : undefined;
  const borradas: string[] = [];
  const event = {
    url: new URL(`http://localhost${path}`),
    cookies: {
      get: (n: string) => (n === AUTH_COOKIE ? token : undefined),
      delete: (n: string) => borradas.push(n),
    },
    locals: {},
  } as unknown as RequestEvent;
  try {
    const res = await handle({
      event,
      resolve: async () => new Response("ok"),
    });
    return { status: res.status, location: null as string | null, borradas };
  } catch (e) {
    const r = e as { status: number; location: string };
    return { status: r.status, location: r.location, borradas };
  }
}

const sinCookies = <T extends { borradas: string[] }>({ borradas: _b, ...resto }: T) => resto;

describe("hooks.server handle", () => {
  it("redirige / según haya sesión", async () => {
    expect(sinCookies(await run("/"))).toEqual({ status: 302, location: "/login" });
    expect(sinCookies(await run("/", "admin"))).toEqual({ status: 302, location: "/panel" });
    expect(sinCookies(await run("/", "pescador"))).toEqual({ status: 302, location: "/pescador" });
  });

  it("protege /panel sin sesión conservando el destino", async () => {
    expect(sinCookies(await run("/panel/competiciones"))).toEqual({
      status: 302,
      location: "/login?next=%2Fpanel%2Fcompeticiones",
    });
  });

  it("no deja volver a /login con sesión", async () => {
    expect(sinCookies(await run("/login", "admin"))).toEqual({ status: 302, location: "/panel" });
    expect(sinCookies(await run("/login", "pescador"))).toEqual({ status: 302, location: "/pescador" });
  });

  it("solo super_admin accede a nueva competición", async () => {
    expect(sinCookies(await run("/panel/competiciones/nueva", "admin"))).toEqual({
      status: 302,
      location: "/panel",
    });
    expect((await run("/panel/usuarios", "admin")).location).toBe("/panel");
    expect((await run("/panel/usuarios", "super_admin")).status).toBe(200);
    expect((await run("/panel/competiciones/nueva", "super_admin")).status).toBe(200);
  });

  it("deja pasar rutas públicas", async () => {
    expect((await run("/competiciones")).status).toBe(200);
  });

  it("el admin solo entra en sus competiciones", async () => {
    expect((await run(`/panel/competiciones/${MIA}/capturas`, "admin")).status).toBe(200);
    expect((await run(`/api/competiciones/${MIA}/stats`, "admin")).status).toBe(200);
    expect(sinCookies(await run(`/panel/competiciones/${AJENA}`, "admin"))).toEqual({
      status: 302,
      location: "/panel/competiciones",
    });
    expect((await run(`/api/competiciones/${AJENA}/stats`, "admin")).status).toBe(403);
  });

  it("el superadmin entra en todas", async () => {
    expect((await run(`/panel/competiciones/${AJENA}`, "super_admin")).status).toBe(200);
    expect((await run(`/api/competiciones/${AJENA}/stats`, "super_admin")).status).toBe(200);
  });

  it("el pescador solo ve su página y la parte pública", async () => {
    expect((await run("/pescador", "pescador")).status).toBe(200);
    expect((await run("/competiciones", "pescador")).status).toBe(200);
    expect((await run("/api/public/competiciones", "pescador")).status).toBe(200);
    expect((await run(`/panel/competiciones/${MIA}`, "pescador")).location).toBe("/pescador");
    expect((await run(`/api/competiciones/${MIA}/capturas`, "pescador")).status).toBe(403);
  });

  it("el staff no entra en la página del pescador, y sin sesión se pide login", async () => {
    expect((await run("/pescador", "admin")).location).toBe("/panel");
    expect((await run("/pescador")).location).toBe("/login?next=%2Fpescador");
  });

  it("cierra la sesión del pescador si se archiva la competición o cambia su contraseña", async () => {
    estadoPescador.valor = { competitionId: MIA, credencialesAt: new Date(), estadoCompeticion: "archivada" };
    const archivada = await run("/pescador", "pescador");
    expect(archivada.location).toBe("/login?next=%2Fpescador");
    expect(archivada.borradas).toEqual([AUTH_COOKIE]);

    estadoPescador.valor = {
      competitionId: MIA,
      credencialesAt: new Date(Date.now() + 60_000),
      estadoCompeticion: "en_curso",
    };
    expect((await run("/pescador", "pescador")).location).toBe("/login?next=%2Fpescador");
  });
});

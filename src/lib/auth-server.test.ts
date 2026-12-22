import { SignJWT } from "jose";
import { describe, expect, it } from "vitest";
import { signToken, verifyToken } from "./auth-server";

const user = { sub: "u1", email: "a@b.es", nombre: "Ana", rol: "admin" as const };

describe("auth-server", () => {
  it("firma y verifica un token", async () => {
    const payload = await verifyToken(await signToken(user));
    expect(payload).toMatchObject(user);
    expect(payload!.exp).toBeGreaterThan(payload!.iat);
  });

  it("rechaza tokens manipulados o basura", async () => {
    const token = await signToken(user);
    expect(await verifyToken(token.slice(0, -2) + "xx")).toBeNull();
    expect(await verifyToken("no-es-un-jwt")).toBeNull();
  });

  it("rechaza tokens firmados con otra clave", async () => {
    const forged = await new SignJWT({ ...user })
      .setProtectedHeader({ alg: "HS256" })
      .setIssuedAt()
      .setExpirationTime("1h")
      .sign(new TextEncoder().encode("otra-clave"));
    expect(await verifyToken(forged)).toBeNull();
  });

  it("rechaza tokens sin los campos requeridos", async () => {
    const incomplete = await new SignJWT({ email: "a@b.es" })
      .setProtectedHeader({ alg: "HS256" })
      .setIssuedAt()
      .setExpirationTime("1h")
      .sign(new TextEncoder().encode("dev-secret-please-change-in-production"));
    expect(await verifyToken(incomplete)).toBeNull();
  });

  it("firma sesiones de pescador con su competición", async () => {
    const pescador = { sub: "p1", email: "kzt4-007", nombre: "Ana", rol: "pescador" as const, competitionId: "c1" };
    const payload = await verifyToken(await signToken(pescador));
    expect(payload).toMatchObject(pescador);
  });

  it("rechaza sesiones de pescador sin competición o con un rol desconocido", async () => {
    const clave = new TextEncoder().encode("dev-secret-please-change-in-production");
    const firmar = (datos: Record<string, unknown>) =>
      new SignJWT(datos).setProtectedHeader({ alg: "HS256" }).setIssuedAt().setExpirationTime("1h").sign(clave);
    expect(await verifyToken(await firmar({ sub: "p1", email: "x", nombre: "A", rol: "pescador" }))).toBeNull();
    expect(await verifyToken(await firmar({ sub: "u", email: "x", nombre: "A", rol: "rey" }))).toBeNull();
  });
});

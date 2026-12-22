import { describe, expect, it } from "vitest";
import { banderaDeComunidad, nombreCortoComunidad } from "./banderas";

describe("banderas", () => {
  it("da la bandera por el nombre de la comunidad, sin importar tildes ni mayúsculas", () => {
    expect(banderaDeComunidad("Asturias, Principado de")).toBe("/banderas/asturias.png");
    expect(banderaDeComunidad("CATALUÑA")).toBe("/banderas/cataluna.png");
    expect(banderaDeComunidad("Castilla y León")).toBe("/banderas/castilla-y-leon.png");
  });

  it("null si no hay comunidad o no existe", () => {
    expect(banderaDeComunidad(null)).toBeNull();
    expect(banderaDeComunidad("")).toBeNull();
    expect(banderaDeComunidad("Portugal")).toBeNull();
  });

  it("nombre corto", () => {
    expect(nombreCortoComunidad("Madrid, Comunidad de")).toBe("Madrid");
    expect(nombreCortoComunidad("Galicia")).toBe("Galicia");
    expect(nombreCortoComunidad("Otra")).toBe("Otra");
  });
});

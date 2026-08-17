import { describe, expect, it } from "vitest";
import {
  deriveDisplayName,
  isApplePrivateRelay,
  NOMBRE_POR_DEFECTO,
  necesitaNombreReal,
} from "@/server/auth/display-name";

// El nombre que sale de aquí es PÚBLICO: se muestra como anfitrión en la ficha del vehículo y como
// interlocutor en el chat. Por eso el test que más importa de este archivo es el que comprueba que
// el correo NUNCA se convierte en nombre — era el comportamiento anterior y filtraba la dirección
// de cualquiera que entrara con un proveedor que no mandara nombre.

describe("deriveDisplayName", () => {
  it("usa full_name cuando el proveedor lo manda", () => {
    expect(deriveDisplayName({ full_name: "Ana Restrepo" })).toBe(
      "Ana Restrepo",
    );
  });

  it("acepta `name`, que es como lo manda Google", () => {
    expect(deriveDisplayName({ name: "Carlos Gómez" })).toBe("Carlos Gómez");
  });

  it("compone el nombre partido que manda Apple la primera vez", () => {
    expect(
      deriveDisplayName({ given_name: "María", family_name: "Lozano" }),
    ).toBe("María Lozano");
  });

  it("recorta los espacios sobrantes", () => {
    expect(deriveDisplayName({ full_name: "  Ana Restrepo  " })).toBe(
      "Ana Restrepo",
    );
  });

  describe("nunca publica el correo", () => {
    // El defecto que esto corrige: `full_name ?? name ?? user.email ?? "Usuario"` dejaba la
    // dirección de correo como nombre visible para los demás usuarios.
    it("no cae al correo aunque venga en el metadata", () => {
      const nombre = deriveDisplayName({ email: "ana@gmail.com" });
      expect(nombre).toBe(NOMBRE_POR_DEFECTO);
      expect(nombre).not.toContain("@");
    });

    it("no publica el alias de reenvío privado de Apple", () => {
      const nombre = deriveDisplayName({
        email: "a1b2c3@privaterelay.appleid.com",
      });
      expect(nombre).not.toContain("privaterelay");
    });
  });

  describe("cadenas vacías", () => {
    // `??` solo atrapa null y undefined. Apple manda `full_name: ""` cuando el usuario decide no
    // compartir su nombre, y eso pasaba como nombre válido dejando la ficha en blanco.
    it("trata full_name vacío como ausente", () => {
      expect(deriveDisplayName({ full_name: "" })).toBe(NOMBRE_POR_DEFECTO);
    });

    it("trata full_name con solo espacios como ausente", () => {
      expect(deriveDisplayName({ full_name: "   " })).toBe(NOMBRE_POR_DEFECTO);
    });

    it("cae al siguiente candidato si el primero viene vacío", () => {
      expect(deriveDisplayName({ full_name: "", name: "Carlos" })).toBe(
        "Carlos",
      );
    });
  });

  it("sobrevive a un metadata nulo", () => {
    expect(deriveDisplayName(null)).toBe(NOMBRE_POR_DEFECTO);
  });
});

describe("isApplePrivateRelay", () => {
  it("reconoce el alias de reenvío", () => {
    expect(isApplePrivateRelay("a1b2c3@privaterelay.appleid.com")).toBe(true);
  });

  it("no confunde un correo normal", () => {
    expect(isApplePrivateRelay("ana@gmail.com")).toBe(false);
  });

  it("sobrevive a null", () => {
    expect(isApplePrivateRelay(null)).toBe(false);
  });
});

describe("necesitaNombreReal", () => {
  // Apple manda el nombre SOLO en la primera autorización. Si se pierde, el usuario se queda en el
  // genérico para siempre, y en un marketplace donde alguien entrega su carro eso no basta.
  it("detecta al usuario que se quedó con el nombre genérico", () => {
    expect(necesitaNombreReal(NOMBRE_POR_DEFECTO)).toBe(true);
  });

  it("no molesta a quien ya tiene nombre", () => {
    expect(necesitaNombreReal("Ana Restrepo")).toBe(false);
  });
});

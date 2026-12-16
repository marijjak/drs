import { describe, expect, it } from "vitest";
import { danas, proveriRegistraciju, trajanje } from "../utils/validacija";

const ISPRAVNA = {
  ime: "Mika", prezime: "Mikić", email: "mika@primer.rs", datum_rodjenja: "1992-04-10", pol: "muski",
  drzava: "Srbija", ulica: "Dunavska", broj: "7", lozinka: "Lozinka123", ponovljena: "Lozinka123",
};

describe("proveriRegistraciju", () => {
  it("prihvata ispravnu formu", () => {
    expect(proveriRegistraciju(ISPRAVNA)).toEqual({});
  });

  it.each([
    ["ime", ""],
    ["drzava", "   "],
    ["broj", "12345678901"],
    ["email", "nije-email"],
    ["datum_rodjenja", ""],
    ["datum_rodjenja", danas()],
    ["pol", ""],
    ["lozinka", "kratka"],
    ["ponovljena", "Druga1234"],
  ])("odbija %s = '%s'", (polje, vrednost) => {
    expect(proveriRegistraciju({ ...ISPRAVNA, [polje]: vrednost })).toHaveProperty(polje);
  });
});

it("ispisuje trajanje blokade", () => {
  expect(trajanje(900)).toBe("15 min 0 s");
  expect(trajanje(59)).toBe("59 s");
});

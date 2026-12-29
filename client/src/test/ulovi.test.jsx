import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import App from "../App";
import { posaljiZahtev, sacuvajToken } from "../api/klijent";
import { AuthProvider } from "../context/AuthContext";
import { proveriUlov } from "../utils/ulovi";
import { danas } from "../utils/validacija";

vi.mock("../api/klijent", async (original) => ({ ...(await original()), posaljiZahtev: vi.fn() }));

const KORISNIK = { id: 7, ime: "Petar", prezime: "Ilić", uloga: "ribolovac" };
const SOM = {
  id: 1, vrsta: "som", tezina_kg: 18.4, duzina_cm: 130, datum: "2026-05-01", slika: null,
  user_id: 8, korisnik: "Ana Savić", location_id: 1, lokacija: "Tisa kod Titela",
};
const SARAN = { ...SOM, id: 2, vrsta: "šaran", tezina_kg: 4.25, duzina_cm: 62.5, datum: "2026-06-14", user_id: 7, korisnik: "Petar Ilić" };
const TISA = {
  id: 1, autor_id: 2, autor: "Milan Jovanović", naziv: "Tisa kod Titela", tip_vode: "reka", latitude: 45.205, longitude: 20.313,
  ciljne_ribe: ["smuđ"], tezina: "srednji", sezona: "leto", doba_dana: "jutro", trajanje_izleta: "4 sata", broj_ribolovaca: 2,
  oprema_mamci: "Crvi.", tehnika: "1. Baci.", nocni_ribolov: false, besplatno: false, za_decu: false, potrebna_dozvola: true,
  slika: null, datum_kreiranja: "2026-12-17T10:00:00+00:00",
  prosecna_ocena: null, broj_ocena: 0, broj_omiljenih: 0, moja_ocena: null, omiljena: false,
  ulovi: [SARAN, SOM], rekordni_ulov: SOM,
};

let odgovori;

function prikazi(putanja, korisnik = KORISNIK) {
  if (korisnik) {
    sacuvajToken("token");
    odgovori["GET /api/users/me"] = korisnik;
  }
  render(
    <MemoryRouter initialEntries={[putanja]}>
      <AuthProvider><App /></AuthProvider>
    </MemoryRouter>
  );
  return userEvent.setup();
}

const dnevnik = () => screen.findByRole("region", { name: "Dnevnik ulova" });
const slanja = (metoda) => posaljiZahtev.mock.calls.filter(([m]) => m === metoda);

async function popuni(osoba, forma, unos) {
  for (const [naziv, vrednost] of Object.entries(unos)) {
    const polje = within(forma).getByLabelText(naziv);
    await osoba.clear(polje);
    await osoba.type(polje, vrednost);
  }
}

beforeEach(() => {
  odgovori = {
    "GET /api/locations/1": TISA,
    "GET /api/users/me/catches": { ulovi: [SARAN] },
  };
  posaljiZahtev.mockReset().mockImplementation(async (metoda, putanja) => {
    const kljuc = `${metoda} ${putanja}`;
    if (!(kljuc in odgovori)) throw { status: 500, greska: `Neočekivan zahtev: ${kljuc}` };
    if (odgovori[kljuc]?.baci) throw odgovori[kljuc].baci;
    return odgovori[kljuc];
  });
});

afterEach(() => vi.restoreAllMocks());

describe("proveriUlov", () => {
  const ISPRAVAN = { vrsta: "som", tezina_kg: "4,25", duzina_cm: "62.5", datum: "2026-06-14", slika: null };
  const slika = (ime, velicina) => ({ name: ime, size: velicina });

  it("prihvata ispravan ulov, sa slikom i bez nje", () => {
    expect(proveriUlov(ISPRAVAN)).toEqual({});
    expect(proveriUlov({ ...ISPRAVAN, datum: danas(), slika: slika("riba.JPG", 100) })).toEqual({});
  });

  it.each([
    ["vrsta", "  "], ["vrsta", "a".repeat(81)],
    ["tezina_kg", ""], ["tezina_kg", "0"], ["tezina_kg", "-2"], ["tezina_kg", "abc"], ["tezina_kg", "1000,5"],
    ["tezina_kg", "0,0001"], ["tezina_kg", "1e2"],
    ["duzina_cm", "0"], ["duzina_cm", "1001"], ["duzina_cm", "10,55"],
    ["datum", ""], ["datum", "2999-01-01"], ["datum", "0001-01-01"],
    ["slika", slika("riba.gif", 100)], ["slika", slika("riba.png", 0)], ["slika", slika("riba.png", 2097153)],
  ])("odbija %s = %o", (polje, vrednost) => {
    expect(Object.keys(proveriUlov({ ...ISPRAVAN, [polje]: vrednost }))).toEqual([polje]);
  });
});

it("stranica lokacije prikazuje rekord i sve ulove, a dugmad samo na mom", async () => {
  prikazi("/lokacije/1");
  const deo = await dnevnik();
  expect(within(deo).getByText("Rekordni ulov").parentElement).toHaveTextContent("Som, 18,4 kg · 130 cm");
  expect(within(deo).getAllByRole("listitem").map((r) => within(r).getByRole("heading").textContent)).toEqual(["Šaran", "Som"]);
  expect(await within(deo).findByRole("button", { name: "Izmeni ulov: šaran" })).toBeInTheDocument();
  expect(within(deo).queryByRole("button", { name: "Izmeni ulov: som" })).not.toBeInTheDocument();
  expect(within(deo).queryByRole("button", { name: "Obriši ulov: som" })).not.toBeInTheDocument();
});

it("neprijavljen vidi ulove i poziv na prijavu, a admin nema dugme za dodavanje", async () => {
  prikazi("/lokacije/1", null);
  const deo = await dnevnik();
  expect(within(deo).getByRole("link", { name: "Prijavite se" })).toBeInTheDocument();
  expect(within(deo).queryByRole("button")).not.toBeInTheDocument();
});

it("admin ne može da zabeleži ulov", async () => {
  prikazi("/lokacije/1", { ...KORISNIK, uloga: "admin", id: 99 });
  const deo = await dnevnik();
  await screen.findByRole("link", { name: "Korisnici" });
  expect(within(deo).queryByRole("button")).not.toBeInTheDocument();
});

it("dodavanje ulova šalje brojeve i osvežava listu i rekord", async () => {
  odgovori["GET /api/locations/1"] = { ...TISA, ulovi: [], rekordni_ulov: null };
  odgovori["POST /api/locations/1/catches"] = SARAN;
  const osoba = prikazi("/lokacije/1");
  expect(await screen.findByText("Na ovoj lokaciji još nema zabeleženih ulova.")).toBeInTheDocument();
  await osoba.click(await screen.findByRole("button", { name: "Zabeleži ulov" }));

  const forma = screen.getByRole("form", { name: "Nov ulov" });
  expect(within(forma).getByLabelText("Datum ulova")).toHaveValue(danas());
  await popuni(osoba, forma, { "Vrsta ribe": "šaran", "Težina (kg)": "4,25", "Dužina (cm)": "62,5" });
  odgovori["GET /api/locations/1"] = { ...TISA, ulovi: [SARAN], rekordni_ulov: SARAN };
  await osoba.click(within(forma).getByRole("button", { name: "Sačuvaj ulov" }));

  expect(await screen.findByText("Rekordni ulov")).toBeInTheDocument();
  expect(screen.queryByRole("form")).not.toBeInTheDocument();
  expect(slanja("POST")).toEqual([
    ["POST", "/api/locations/1/catches", { vrsta: "šaran", tezina_kg: 4.25, duzina_cm: 62.5, datum: danas() }],
  ]);
});

it("slika se šalje zajedno sa podacima", async () => {
  odgovori["POST /api/locations/1/catches"] = SARAN;
  const osoba = prikazi("/lokacije/1");
  await osoba.click(await screen.findByRole("button", { name: "Zabeleži ulov" }));
  const forma = screen.getByRole("form", { name: "Nov ulov" });
  await popuni(osoba, forma, { "Vrsta ribe": "šaran", "Težina (kg)": "4", "Dužina (cm)": "60" });
  await osoba.upload(within(forma).getByLabelText(/Slika ulova/), new File(["abc"], "riba.png", { type: "image/png" }));
  await osoba.click(within(forma).getByRole("button", { name: "Sačuvaj ulov" }));

  await waitFor(() => expect(slanja("POST")).toHaveLength(1));
  const telo = slanja("POST")[0][2];
  expect(JSON.parse(telo.get("podaci"))).toMatchObject({ vrsta: "šaran", tezina_kg: 4 });
  expect(telo.get("slika").name).toBe("riba.png");
});

it("neispravna forma se ne šalje", async () => {
  const osoba = prikazi("/lokacije/1");
  await osoba.click(await screen.findByRole("button", { name: "Zabeleži ulov" }));
  await osoba.click(screen.getByRole("button", { name: "Sačuvaj ulov" }));
  expect(screen.getAllByText("Ovo polje je obavezno.")).toHaveLength(3);
  expect(screen.getByLabelText("Vrsta ribe")).toHaveAttribute("aria-invalid", "true");
  expect(slanja("POST")).toHaveLength(0);
});

it("greška servera se prikazuje ispod polja, a unos ostaje", async () => {
  odgovori["POST /api/locations/1/catches"] = {
    baci: { status: 400, greska: "Proverite označena polja.", greske: { vrsta: ["Vrsta nije ispravna."] } },
  };
  const osoba = prikazi("/lokacije/1");
  await osoba.click(await screen.findByRole("button", { name: "Zabeleži ulov" }));
  await popuni(osoba, screen.getByRole("form"), { "Vrsta ribe": "xyz", "Težina (kg)": "4", "Dužina (cm)": "60" });
  await osoba.click(screen.getByRole("button", { name: "Sačuvaj ulov" }));
  expect(await screen.findByText("Vrsta nije ispravna.")).toBeInTheDocument();
  expect(screen.getByLabelText("Vrsta ribe")).toHaveValue("xyz");
});

it("Moji ulovi: brojevi iznad liste", async () => {
  odgovori["GET /api/users/me/catches"] = { ulovi: [SARAN, { ...SOM, location_id: 2 }, { ...SARAN, id: 3 }] };
  prikazi("/moji-ulovi");
  const broj = async (naziv) => (await screen.findByText(naziv)).nextElementSibling;
  expect(await broj("Zabeleženi ulovi")).toHaveTextContent(/^3$/);
  expect(await broj("Najveći ulov")).toHaveTextContent("18,4 kgsom");
  expect(await broj("Najčešća vrsta")).toHaveTextContent("Šaran");
  expect(await broj("Mesta sa ulovom")).toHaveTextContent(/^2$/);
});

it("Moji ulovi: izmena svog ulova", async () => {
  odgovori["PUT /api/catches/2"] = { ...SARAN, tezina_kg: 5 };
  const osoba = prikazi("/moji-ulovi");
  expect(await screen.findByRole("link", { name: "Tisa kod Titela" })).toHaveAttribute("href", "/lokacije/1");
  await osoba.click(screen.getByRole("button", { name: "Izmeni ulov: šaran" }));

  const forma = screen.getByRole("form", { name: "Izmena ulova" });
  expect(within(forma).getByLabelText("Težina (kg)")).toHaveValue("4,25");
  await popuni(osoba, forma, { "Težina (kg)": "5" });
  odgovori["GET /api/users/me/catches"] = { ulovi: [{ ...SARAN, tezina_kg: 5 }] };
  await osoba.click(within(forma).getByRole("button", { name: "Sačuvaj ulov" }));

  expect(await within(await screen.findByRole("listitem")).findByText("5 kg")).toBeInTheDocument();
  expect(slanja("PUT")).toEqual([
    ["PUT", "/api/catches/2", { vrsta: "šaran", tezina_kg: 5, duzina_cm: 62.5, datum: "2026-06-14" }],
  ]);
});

it("Moji ulovi: brisanje traži potvrdu", async () => {
  odgovori["DELETE /api/catches/2"] = null;
  const potvrda = vi.spyOn(window, "confirm").mockReturnValue(false);
  const osoba = prikazi("/moji-ulovi");
  const dugme = await screen.findByRole("button", { name: "Obriši ulov: šaran" });
  await osoba.click(dugme);
  expect(slanja("DELETE")).toHaveLength(0);

  potvrda.mockReturnValue(true);
  odgovori["GET /api/users/me/catches"] = { ulovi: [] };
  await osoba.click(dugme);
  expect(await screen.findByText(/Još nemate zabeleženih ulova/)).toBeInTheDocument();
  expect(slanja("DELETE")).toHaveLength(1);
});

import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, expect, it, vi } from "vitest";
import App from "../App";
import { posaljiZahtev, sacuvajToken } from "../api/klijent";
import { AuthProvider } from "../context/AuthContext";
import { brojOcena } from "../utils/pretraga";

vi.mock("../api/klijent", async (original) => ({ ...(await original()), posaljiZahtev: vi.fn() }));

const KORISNIK = { id: 7, ime: "Petar", prezime: "Ilić", uloga: "ribolovac" };
const TISA = {
  id: 1, autor_id: 2, autor: "Milan Jovanović", naziv: "Tisa kod Titela", tip_vode: "reka", latitude: 45.205, longitude: 20.313,
  ciljne_ribe: ["smuđ"], tezina: "srednji", sezona: "leto", doba_dana: "jutro", trajanje_izleta: "4 sata", broj_ribolovaca: 2,
  oprema_mamci: "Crvi.", tehnika: "1. Baci.", nocni_ribolov: false, besplatno: false, za_decu: false, potrebna_dozvola: true,
  slika: null, datum_kreiranja: "2026-12-17T10:00:00+00:00",
  prosecna_ocena: 4.5, broj_ocena: 2, broj_omiljenih: 0, moja_ocena: null, omiljena: false,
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

beforeEach(() => {
  odgovori = {
    "GET /api/locations": { lokacije: [TISA] },
    "GET /api/locations/1": TISA,
    "GET /api/locations/1/comments": { komentari: [] },
    "GET /api/users/me/favorites": { lokacije: [TISA] },
  };
  posaljiZahtev.mockReset().mockImplementation(async (metoda, putanja) => {
    const odgovor = odgovori[`${metoda} ${putanja}`];
    if (!odgovor) throw { status: 500, greska: `Neočekivan zahtev: ${metoda} ${putanja}` };
    if (odgovor.baci) throw odgovor.baci;
    return odgovor;
  });
});

it("ocena se šalje, a prosek i moja ocena se odmah menjaju", async () => {
  odgovori["POST /api/locations/1/rating"] = { moja_ocena: 3, prosecna_ocena: 4, broj_ocena: 3 };
  const osoba = prikazi("/lokacije/1");
  await osoba.click(await screen.findByRole("button", { name: "Ocena 3" }));

  expect(posaljiZahtev).toHaveBeenCalledWith("POST", "/api/locations/1/rating", { ocena: 3 });
  expect(await screen.findByText("Vaša ocena: 3")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Ocena 3" })).toHaveAttribute("aria-pressed", "true");
  expect(screen.getByRole("region", { name: "Ocena i omiljene" })).toHaveTextContent("4 (3 ocene)");
});

it("srce dodaje u omiljene i uklanja iz njih", async () => {
  odgovori["POST /api/locations/1/favorite"] = { omiljena: true, broj_omiljenih: 1 };
  odgovori["DELETE /api/locations/1/favorite"] = { omiljena: false, broj_omiljenih: 0 };
  const osoba = prikazi("/lokacije/1");

  await osoba.click(await screen.findByRole("button", { name: "Dodaj u omiljene" }));
  const dugme = await screen.findByRole("button", { name: "U omiljenima" });
  expect(screen.getByText(/u omiljenima: 1/)).toBeInTheDocument();
  await osoba.click(dugme);
  expect(await screen.findByRole("button", { name: "Dodaj u omiljene" })).toBeInTheDocument();
});

it("greška servera pri ocenjivanju se prikazuje, a ocena ostaje ista", async () => {
  odgovori["POST /api/locations/1/rating"] = { baci: { status: 0, greska: "Server trenutno nije dostupan." } };
  const osoba = prikazi("/lokacije/1");
  await osoba.click(await screen.findByRole("button", { name: "Ocena 5" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("Server trenutno nije dostupan.");
  expect(screen.getByText("Ocenite lokaciju")).toBeInTheDocument();
});

it("autor ne vidi zvezdice na svojoj lokaciji", async () => {
  prikazi("/lokacije/1", { ...KORISNIK, id: 2, uloga: "autor" });
  expect(await screen.findByText("Ne možete oceniti svoju lokaciju.")).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Ocena 1" })).not.toBeInTheDocument();
});

it("neprijavljen vidi prosek i poziv na prijavu", async () => {
  prikazi("/lokacije/1", null);
  const deo = await screen.findByRole("region", { name: "Ocena i omiljene" });
  expect(deo).toHaveTextContent("4,5 (2 ocene)");
  expect(within(deo).getByRole("link", { name: "Prijavite se" })).toHaveAttribute("href", "/prijava");
  expect(within(deo).queryByRole("button")).not.toBeInTheDocument();
});

it("lista lokacija prikazuje prosečnu ocenu", async () => {
  prikazi("/", null);
  expect(await screen.findByText(/4,5 \(2 ocene\)/)).toBeInTheDocument();
});

it("Moje omiljene: pregled i uklanjanje", async () => {
  odgovori["DELETE /api/locations/1/favorite"] = { omiljena: false, broj_omiljenih: 0 };
  const osoba = prikazi("/omiljene");
  expect(await screen.findByRole("link", { name: "Tisa kod Titela" })).toHaveAttribute("href", "/lokacije/1");
  await osoba.click(screen.getByRole("button", { name: "Ukloni iz omiljenih: Tisa kod Titela" }));
  expect(await screen.findByText(/Još nemate omiljenih lokacija/)).toBeInTheDocument();
});

it("množina ocena", () => {
  expect([1, 2, 5, 12, 22].map(brojOcena)).toEqual(["1 ocena", "2 ocene", "5 ocena", "12 ocena", "22 ocene"]);
});

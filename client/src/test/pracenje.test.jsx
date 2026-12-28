import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import App from "../App";
import { posaljiZahtev, sacuvajToken } from "../api/klijent";
import { slusajNoveUlove } from "../api/pracenje";
import { AuthProvider } from "../context/AuthContext";

vi.mock("../api/klijent", async (original) => ({ ...(await original()), API_URL: "http://server", posaljiZahtev: vi.fn() }));

const KORISNIK = { id: 7, ime: "Petar", prezime: "Ilić", uloga: "ribolovac" };
const TISA = {
  id: 1, autor_id: 2, autor: "Milan Jovanović", naziv: "Tisa kod Titela", tip_vode: "reka", latitude: 45.205, longitude: 20.313,
  ciljne_ribe: ["smuđ"], tezina: "srednji", sezona: "leto", doba_dana: "jutro", trajanje_izleta: "4 sata", broj_ribolovaca: 2,
  oprema_mamci: "Crvi.", tehnika: "1. Baci.", slika: null, datum_kreiranja: "2026-12-17T10:00:00+00:00",
  prosecna_ocena: null, broj_ocena: 0, broj_omiljenih: 0, moja_ocena: null, omiljena: false, prati: false,
  ulovi: [], rekordni_ulov: null,
};
const SOM = {
  id: 5, vrsta: "som", tezina_kg: 12.5, duzina_cm: 110, datum: "2026-06-14", slika: null,
  user_id: 8, korisnik: "Ana Savić", location_id: 1, lokacija: "Tisa kod Titela",
};
const PORUKA = { tip: "nov_ulov", ulov_id: 5, location_id: 1, lokacija: "Tisa kod Titela", korisnik: "Ana Savić", vrsta: "som", tezina_kg: 12.5 };

let veze;
let odgovori;

beforeEach(() => {
  veze = [];
  vi.stubGlobal("WebSocket", class {
    constructor(adresa) {
      this.adresa = adresa;
      this.close = vi.fn();
      veze.push(this);
    }
  });
  odgovori = {
    "GET /api/users/me": KORISNIK, "GET /api/locations/1": TISA, "GET /api/users/me/catches": { ulovi: [] },
    "POST /api/locations/1/follow": { prati: true }, "DELETE /api/locations/1/follow": { prati: false },
  };
  posaljiZahtev.mockReset().mockImplementation(async (metoda, putanja) => {
    const odgovor = odgovori[`${metoda} ${putanja}`];
    if (!odgovor) throw { status: 503, greska: "Nije dostupno." };
    return odgovor;
  });
});

afterEach(() => vi.useRealTimers());

function prikazi(putanja, prijavljen = true) {
  if (prijavljen) sacuvajToken("tajni token");
  render(<MemoryRouter initialEntries={[putanja]}><AuthProvider><App /></AuthProvider></MemoryRouter>);
  return userEvent.setup();
}

const stigni = (poruka) => act(() => veze.at(-1).onmessage({ data: JSON.stringify(poruka) }));

it("dugme Prati uključuje i isključuje praćenje", async () => {
  const osoba = prikazi("/lokacije/1");
  const dugme = await screen.findByRole("button", { name: "Prati" });
  expect(dugme).toHaveAttribute("aria-pressed", "false");

  await osoba.click(dugme);
  const pratim = await screen.findByRole("button", { name: "Pratite" });
  expect(pratim).toHaveAttribute("aria-pressed", "true");
  await osoba.click(pratim);
  expect(await screen.findByRole("button", { name: "Prati" })).toBeInTheDocument();
});

it("neprijavljen nema dugme Prati ni vezu za obaveštenja", async () => {
  prikazi("/lokacije/1", false);
  await screen.findByRole("heading", { level: 1, name: "Tisa kod Titela" });
  expect(screen.queryByRole("button", { name: "Prati" })).not.toBeInTheDocument();
  expect(veze).toHaveLength(0);
});

it("nov ulov stiže na bilo kojoj stranici i vodi na lokaciju", async () => {
  const osoba = prikazi("/moji-ulovi");
  await waitFor(() => expect(veze).toHaveLength(1));
  expect(veze[0].adresa).toBe("ws://server/ws/notifications?token=tajni%20token");

  stigni(PORUKA);
  const obavestenja = screen.getByRole("region", { name: "Obaveštenja" });
  expect(obavestenja).toHaveTextContent("Ana Savić: Som, 12,5 kg");
  await osoba.click(within(obavestenja).getByRole("link", { name: "Tisa kod Titela" }));

  expect(await screen.findByRole("heading", { level: 1, name: "Tisa kod Titela" })).toBeInTheDocument();
  expect(obavestenja).toBeEmptyDOMElement();
});

it("otvorena stranica lokacije odmah prikazuje nov ulov", async () => {
  prikazi("/lokacije/1");
  expect(await screen.findByText("Na ovoj lokaciji još nema zabeleženih ulova.")).toBeInTheDocument();
  await waitFor(() => expect(veze).toHaveLength(1));

  odgovori["GET /api/locations/1"] = { ...TISA, ulovi: [SOM], rekordni_ulov: SOM };
  stigni({ ...PORUKA, location_id: 2, ulov_id: 4 });
  expect(screen.queryByText("Rekordni ulov")).not.toBeInTheDocument();
  stigni(PORUKA);
  expect(await screen.findByText("Rekordni ulov")).toBeInTheDocument();
});

it("prikazuje najviše tri obaveštenja i svako može da se zatvori", async () => {
  const osoba = prikazi("/moji-ulovi");
  await waitFor(() => expect(veze).toHaveLength(1));
  for (const n of [1, 2, 3, 4]) stigni({ ...PORUKA, ulov_id: n, lokacija: `Mesto ${n}` });
  stigni({ tip: "nesto_drugo" });

  const linkovi = () => within(screen.getByRole("region", { name: "Obaveštenja" })).queryAllByRole("link").map((l) => l.textContent);
  expect(linkovi()).toEqual(["Mesto 4", "Mesto 3", "Mesto 2"]);
  await osoba.click(screen.getByRole("button", { name: "Zatvori obaveštenje: Mesto 3" }));
  expect(linkovi()).toEqual(["Mesto 4", "Mesto 2"]);
});

it("odjava zatvara vezu", async () => {
  odgovori["POST /api/auth/logout"] = {};
  const osoba = prikazi("/moji-ulovi");
  await waitFor(() => expect(veze).toHaveLength(1));
  await osoba.click(await screen.findByRole("button", { name: "Odjavi se" }));
  await waitFor(() => expect(veze[0].close).toHaveBeenCalled());
});

it("prekinuta veza se ponovo otvara, a odbijen token i zatvaranje ne", () => {
  vi.useFakeTimers();
  const zatvori = slusajNoveUlove(vi.fn());
  veze[0].onclose({ code: 1006 });
  vi.advanceTimersByTime(5000);
  expect(veze).toHaveLength(2);

  veze[1].onclose({ code: 1008 });
  vi.advanceTimersByTime(60000);
  expect(veze).toHaveLength(2);

  zatvori();
  veze[1].onclose({ code: 1000 });
  vi.advanceTimersByTime(60000);
  expect(veze).toHaveLength(2);
});

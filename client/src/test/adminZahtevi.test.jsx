import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, expect, it, vi } from "vitest";
import { obrisiKorisnika, odluciOZahtevu, slusajNoveZahteve, sviKorisnici, zahteviZaUlogu } from "../api/admin";
import AdminKorisnici from "../pages/AdminKorisnici";
import AdminZahtevi from "../pages/AdminZahtevi";

vi.mock("../api/admin");

const ZAHTEV = {
  id: 1, user_id: 4, ime: "Mika Mikić", email: "mika@primer.rs", status: "na_cekanju",
  razlog_odbijanja: null, datum_zahteva: "2026-12-15T18:30:00+00:00", datum_odluke: null,
};

let javiNovZahtev;

beforeEach(() => {
  vi.resetAllMocks();
  zahteviZaUlogu.mockResolvedValue([ZAHTEV]);
  slusajNoveZahteve.mockImplementation((naNovZahtev) => {
    javiNovZahtev = naNovZahtev;
    return () => {};
  });
});

function prikazi(stranica) {
  render(<MemoryRouter>{stranica}</MemoryRouter>);
  return userEvent.setup();
}

it("odobrava zahtev", async () => {
  odluciOZahtevu.mockResolvedValue({ ...ZAHTEV, status: "odobren" });
  const osoba = prikazi(<AdminZahtevi />);

  await osoba.click(await screen.findByRole("button", { name: "Odobri" }));

  expect(odluciOZahtevu).toHaveBeenCalledWith(1, "odobren", undefined);
  expect(await screen.findByText("Zahtev je odobren.")).toBeInTheDocument();
  expect(screen.getByText("Mika Mikić").closest("li")).toHaveTextContent("Odobren");
});

it("odbijanje traži razlog", async () => {
  odluciOZahtevu.mockResolvedValue({ ...ZAHTEV, status: "odbijen", razlog_odbijanja: "Nepotpun profil." });
  const osoba = prikazi(<AdminZahtevi />);
  await osoba.click(await screen.findByRole("button", { name: "Odbij" }));
  const prozor = screen.getByRole("dialog", { name: "Odbijanje zahteva: Mika Mikić" });

  await osoba.click(within(prozor).getByRole("button", { name: "Odbij zahtev" }));
  expect(within(prozor).getByText("Za odbijanje zahteva mora se navesti razlog.")).toBeInTheDocument();
  expect(odluciOZahtevu).not.toHaveBeenCalled();

  await osoba.type(within(prozor).getByLabelText("Razlog odbijanja (obavezno)"), "Nepotpun profil.");
  await osoba.click(within(prozor).getByRole("button", { name: "Odbij zahtev" }));

  expect(odluciOZahtevu).toHaveBeenCalledWith(1, "odbijen", "Nepotpun profil.");
  const obradjen = (await screen.findByText("Razlog: Nepotpun profil.")).closest("li");
  expect(obradjen).toHaveTextContent("Mika Mikić");
  expect(obradjen).toHaveTextContent("Odbijen");
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
});

it("greška servera pri odbijanju ostaje u prozoru", async () => {
  odluciOZahtevu.mockRejectedValue({ status: 400, greska: "Zahtev je već obrađen." });
  const osoba = prikazi(<AdminZahtevi />);
  await osoba.click(await screen.findByRole("button", { name: "Odbij" }));
  await osoba.type(screen.getByLabelText("Razlog odbijanja (obavezno)"), "x");
  await osoba.click(screen.getByRole("button", { name: "Odbij zahtev" }));

  expect(within(screen.getByRole("dialog")).getByText("Zahtev je već obrađen.")).toBeInTheDocument();
});

it("nov zahtev stiže uživo i ne duplira se", async () => {
  prikazi(<AdminZahtevi />);
  await screen.findByText(/Mika Mikić/);
  const nov = { tip: "nov_zahtev_za_ulogu", zahtev_id: 2, korisnik_id: 5, ime: "Ana Savić", vreme: "2026-12-16T10:00:00+00:00" };

  act(() => javiNovZahtev(nov));
  act(() => javiNovZahtev(nov));

  expect(screen.getByRole("heading", { name: "Na čekanju (2)" })).toBeInTheDocument();
  expect(screen.getByText("NOVO").closest("li")).toHaveTextContent("Ana Savić");
});

it("briše korisnika posle potvrde, a admin nema dugme za brisanje", async () => {
  sviKorisnici.mockResolvedValue([
    { id: 1, ime: "Ana", prezime: "Admin", email: "admin@primer.rs", uloga: "admin" },
    { id: 2, ime: "Pera", prezime: "Perić", email: "pera@primer.rs", uloga: "ribolovac" },
  ]);
  obrisiKorisnika.mockResolvedValue(null);
  vi.spyOn(window, "confirm").mockReturnValueOnce(false).mockReturnValueOnce(true);
  const osoba = prikazi(<AdminKorisnici />);
  const dugme = await screen.findByRole("button", { name: "Obriši" });

  await osoba.click(dugme);
  expect(obrisiKorisnika).not.toHaveBeenCalled();
  await osoba.click(dugme);

  expect(obrisiKorisnika).toHaveBeenCalledWith(2);
  expect(await screen.findByText("Nalog je obrisan.")).toBeInTheDocument();
  expect(screen.queryByText("Pera Perić")).not.toBeInTheDocument();
});

it("korisnici se traže po imenu ili emailu i po ulozi", async () => {
  sviKorisnici.mockResolvedValue([
    { id: 2, ime: "Pera", prezime: "Đurić", email: "pera@primer.rs", uloga: "ribolovac" },
    { id: 3, ime: "Ana", prezime: "Savić", email: "ana@primer.rs", uloga: "autor" },
  ]);
  const osoba = prikazi(<AdminKorisnici />);
  await screen.findByText("Pera Đurić");

  await osoba.click(screen.getByRole("button", { name: "Autori (1)" }));
  expect(screen.queryByText("Pera Đurić")).not.toBeInTheDocument();
  expect(screen.getByText("Ana Savić")).toBeInTheDocument();

  await osoba.click(screen.getByRole("button", { name: "Svi (2)" }));
  await osoba.type(screen.getByLabelText("Ime ili email"), "djuric");
  expect(screen.getByText("Pera Đurić")).toBeInTheDocument();
  expect(screen.queryByText("Ana Savić")).not.toBeInTheDocument();

  await osoba.type(screen.getByLabelText("Ime ili email"), "x");
  expect(screen.getByText("Nijedan korisnik ne odgovara pretrazi.")).toBeInTheDocument();
});

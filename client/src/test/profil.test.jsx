import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, expect, it, vi } from "vitest";
import { mojeLokacije, omiljeneLokacije } from "../api/lokacije";
import { izmeniProfil, mojProfil, postaviSliku, zatraziUloguAutora } from "../api/profil";
import { mojiUlovi } from "../api/ulovi";
import { AuthProvider } from "../context/AuthContext";
import MojProfil from "../pages/MojProfil";
import { najcescaVrsta, najveciUlov } from "../utils/ulovi";

vi.mock("../api/profil", () => ({
  mojProfil: vi.fn(),
  izmeniProfil: vi.fn(),
  postaviSliku: vi.fn(),
  zatraziUloguAutora: vi.fn(),
  urlSlike: (slika) => `/uploads/${slika}`,
}));

vi.mock("../api/ulovi", () => ({ mojiUlovi: vi.fn() }));
vi.mock("../api/lokacije", async (original) => ({ ...(await original()), mojeLokacije: vi.fn(), omiljeneLokacije: vi.fn() }));

const ulov = (id, vrsta, tezina_kg) => ({
  id, vrsta, tezina_kg, duzina_cm: 50, datum: "2026-10-04", slika: null, location_id: 3, lokacija: "Tisa kod Titela",
});
const ULOVI = [ulov(4, "smuđ", 3.4), ulov(3, "šaran", 7.35), ulov(2, "Šaran", 4), ulov(1, "štuka", 5)];
const TISA = { id: 3, naziv: "Tisa kod Titela", tip_vode: "reka", latitude: 45.205, longitude: 20.313, slika: null };

const PROFIL = {
  id: 7, ime: "Jelena", prezime: "Nikolić", email: "jelena@primer.rs", datum_rodjenja: "1990-04-02",
  pol: "zenski", drzava: "Srbija", ulica: "Dunavska", broj: "14", uloga: "ribolovac", slika: null,
};

function prikazi() {
  render(<MemoryRouter><AuthProvider><MojProfil /></AuthProvider></MemoryRouter>);
  return userEvent.setup();
}

beforeEach(() => {
  vi.mocked(mojProfil).mockReset().mockResolvedValue({ ...PROFIL });
  vi.mocked(izmeniProfil).mockReset();
  vi.mocked(postaviSliku).mockReset();
  vi.mocked(zatraziUloguAutora).mockReset();
  vi.mocked(mojiUlovi).mockReset().mockResolvedValue([]);
  vi.mocked(omiljeneLokacije).mockReset().mockResolvedValue([]);
  vi.mocked(mojeLokacije).mockReset().mockResolvedValue([]);
});

it("zaglavlje prikazuje ime, ulogu i izmenu, a podaci su u dve grupe", async () => {
  prikazi();
  const zaglavlje = (await screen.findByRole("heading", { level: 1, name: "Jelena Nikolić" })).closest("header");
  expect(within(zaglavlje).getByText("Ribolovac")).toBeInTheDocument();
  expect(within(zaglavlje).getByRole("button", { name: "Izmeni podatke" })).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Promeni fotografiju" })).not.toBeInTheDocument();
  expect(document.querySelector('input[type="file"]')).toBeNull();

  const licni = screen.getByRole("heading", { name: "Lični podaci" }).closest("section");
  expect(licni).toHaveTextContent("2. april 1990.");
  expect(licni).toHaveTextContent("Ženski");
  const kontakt = screen.getByRole("heading", { name: "Kontakt i adresa" }).closest("section");
  expect(kontakt).toHaveTextContent("jelena@primer.rs");
  expect(kontakt).toHaveTextContent("Dunavska 14");
  expect(screen.getAllByText("Jelena Nikolić")).toHaveLength(1);
});

it("izmena čuva podatke na istim mestima i vraća prikaz sa novim imenom", async () => {
  vi.mocked(izmeniProfil).mockImplementation(async (podaci) => ({ ...PROFIL, ...podaci }));
  const osoba = prikazi();
  await osoba.click(await screen.findByRole("button", { name: "Izmeni podatke" }));
  expect(screen.getByLabelText("Ime").closest("header")).not.toBeNull();
  expect(screen.getByLabelText("Ulica").closest("section")).toHaveTextContent("Kontakt i adresa");

  await osoba.clear(screen.getByLabelText("Ime"));
  await osoba.type(screen.getByLabelText("Ime"), "Jela");
  await osoba.click(screen.getByRole("button", { name: "Sačuvaj podatke" }));

  expect(izmeniProfil).toHaveBeenCalledWith(expect.objectContaining({ ime: "Jela", prezime: "Nikolić", pol: "zenski" }));
  expect(izmeniProfil.mock.calls[0][0]).not.toHaveProperty("uloga");
  expect(await screen.findByRole("heading", { level: 1, name: "Jela Nikolić" })).toBeInTheDocument();
  expect(screen.getByText("Podaci su sačuvani.")).toBeInTheDocument();
});

it("prazno polje se ne šalje, a otkazivanje vraća stare podatke", async () => {
  const osoba = prikazi();
  await osoba.click(await screen.findByRole("button", { name: "Izmeni podatke" }));
  await osoba.clear(screen.getByLabelText("Država"));
  await osoba.click(screen.getByRole("button", { name: "Sačuvaj podatke" }));
  expect(screen.getByText("Država je obavezno polje.")).toBeInTheDocument();
  expect(izmeniProfil).not.toHaveBeenCalled();

  await osoba.click(screen.getByRole("button", { name: "Otkaži" }));
  expect(screen.getByRole("heading", { name: "Kontakt i adresa" }).closest("section")).toHaveTextContent("Srbija");
});

it("greška sa servera stoji uz polje", async () => {
  vi.mocked(izmeniProfil).mockRejectedValue({ status: 409, greske: { email: ["Ovaj email već koristi drugi korisnik."] } });
  const osoba = prikazi();
  await osoba.click(await screen.findByRole("button", { name: "Izmeni podatke" }));
  await osoba.click(screen.getByRole("button", { name: "Sačuvaj podatke" }));
  expect(await screen.findByText("Ovaj email već koristi drugi korisnik.")).toBeInTheDocument();
  expect(screen.getByLabelText("Email")).toHaveAttribute("aria-invalid", "true");
});

it("fotografija se šalje odmah, poruka stoji uz avatar, a isti fajl može ponovo", async () => {
  vi.mocked(postaviSliku).mockResolvedValueOnce({ slika: "nova.png" }).mockRejectedValueOnce({ greske: { slika: ["Neispravna slika."] } });
  const osoba = prikazi();
  await osoba.click(await screen.findByRole("button", { name: "Izmeni podatke" }));
  const ulaz = screen.getByLabelText("Izaberi fotografiju");
  const fajl = new File(["x"], "riba.png", { type: "image/png" });

  await osoba.upload(ulaz, fajl);
  const zaglavlje = screen.getByRole("button", { name: "Promeni fotografiju" }).closest("header");
  expect(await within(zaglavlje).findByText("Fotografija je promenjena.")).toBeInTheDocument();
  expect(zaglavlje.querySelector("img.avatar")).toHaveAttribute("src", "/uploads/nova.png");
  expect(ulaz.value).toBe("");

  await osoba.upload(ulaz, fajl);
  expect(await within(zaglavlje).findByText("Neispravna slika.")).toBeInTheDocument();
  expect(postaviSliku).toHaveBeenCalledTimes(2);
  expect(izmeniProfil).not.toHaveBeenCalled();
});

it("pogrešan tip fajla se ne šalje", async () => {
  const osoba = userEvent.setup({ applyAccept: false });
  render(<MemoryRouter><AuthProvider><MojProfil /></AuthProvider></MemoryRouter>);
  await osoba.click(await screen.findByRole("button", { name: "Izmeni podatke" }));
  await osoba.upload(screen.getByLabelText("Izaberi fotografiju"), new File(["x"], "a.gif", { type: "image/gif" }));
  expect(screen.getByText("Dozvoljene su samo .jpg i .png slike.")).toBeInTheDocument();
  expect(postaviSliku).not.toHaveBeenCalled();
});

it("zahtev za ulogu autora prikazuje status ispod podataka", async () => {
  vi.mocked(zatraziUloguAutora).mockRejectedValueOnce({ greska: "Već imate zahtev koji čeka odluku administratora." })
    .mockResolvedValueOnce({ status: "na_cekanju" });
  const osoba = prikazi();
  await osoba.click(await screen.findByRole("button", { name: "Zatraži ulogu autora" }));
  expect(screen.getByText("Već imate zahtev koji čeka odluku administratora.")).toBeInTheDocument();
  await osoba.click(screen.getByRole("button", { name: "Zatraži ulogu autora" }));
  expect(screen.getByText("Zahtev je poslat i čeka odluku administratora.")).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Zatraži ulogu autora" })).not.toBeInTheDocument();
});

it("autor ne vidi zahtev za ulogu", async () => {
  vi.mocked(mojProfil).mockResolvedValue({ ...PROFIL, uloga: "autor" });
  prikazi();
  expect(await screen.findByText("Autor")).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Zatraži ulogu autora" })).not.toBeInTheDocument();
});

const broj = (naziv) => screen.getByText(naziv, { selector: "dt" }).nextSibling;

it("prikazuje brojeve, tri poslednja ulova i omiljena mesta", async () => {
  mojiUlovi.mockResolvedValue(ULOVI);
  omiljeneLokacije.mockResolvedValue([TISA]);
  prikazi();
  const ulovi = (await screen.findByRole("heading", { name: "Poslednji ulovi" })).closest("section");

  await waitFor(() => expect(broj("Zabeleženi ulovi")).toHaveTextContent("4najčešće šaran"));
  expect(broj("Najveći ulov")).toHaveTextContent("7,35 kgšaran");
  await waitFor(() => expect(broj("Omiljena mesta")).toHaveTextContent("1"));
  expect(within(ulovi).getAllByRole("listitem")).toHaveLength(3);
  expect(within(ulovi).getAllByRole("link", { name: "Tisa kod Titela" })[0]).toHaveAttribute("href", "/lokacije/3");
  const omiljena = screen.getByRole("heading", { name: "Omiljena mesta" }).closest("section");
  expect(within(omiljena).getByRole("link", { name: "Tisa kod Titela" })).toHaveAttribute("href", "/lokacije/3");
  expect(mojeLokacije).not.toHaveBeenCalled();
});

it("autor vidi broj objavljenih lokacija, a prazan dnevnik vodi na kartu", async () => {
  mojProfil.mockResolvedValue({ ...PROFIL, uloga: "autor" });
  mojeLokacije.mockResolvedValue([TISA, { ...TISA, id: 4 }]);
  prikazi();
  await waitFor(() => expect(broj("Objavljene lokacije")).toHaveTextContent("2"));
  expect(broj("Najveći ulov")).toHaveTextContent("–");
  expect(screen.getByRole("link", { name: "Izaberite lokaciju" })).toHaveAttribute("href", "/");
});

it("greška pri učitavanju ulova ne sakriva omiljena mesta ni podatke profila", async () => {
  mojiUlovi.mockRejectedValue({ greska: "Server trenutno nije dostupan." });
  omiljeneLokacije.mockResolvedValue([TISA]);
  prikazi();
  expect(await screen.findByRole("alert")).toHaveTextContent("Server trenutno nije dostupan.");
  expect(broj("Zabeleženi ulovi")).toHaveTextContent("–");
  expect(await screen.findByRole("link", { name: "Tisa kod Titela" })).toBeInTheDocument();
  expect(document.querySelector(".profil-mesta .isecak")).not.toHaveClass("undefined");
  expect(screen.getByRole("heading", { name: "Lični podaci" })).toBeInTheDocument();
});

it("administrator nema ulove, pa se oni i ne traže", async () => {
  mojProfil.mockResolvedValue({ ...PROFIL, uloga: "admin" });
  prikazi();
  expect(await screen.findByRole("link", { name: "Zahtevi" })).toBeInTheDocument();
  expect(mojiUlovi).not.toHaveBeenCalled();
});

it("najveći ulov i najčešća vrsta rade i bez ulova", () => {
  expect(najveciUlov(ULOVI).id).toBe(3);
  expect(najveciUlov([])).toBeNull();
  expect(najcescaVrsta(ULOVI)).toBe("šaran");
  expect(najcescaVrsta([ULOVI[3], ULOVI[0]])).toBe("štuka");
  expect(najcescaVrsta([])).toBeNull();
});

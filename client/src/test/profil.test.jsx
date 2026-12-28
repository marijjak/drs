import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, expect, it, vi } from "vitest";
import { izmeniProfil, mojProfil, postaviSliku, zatraziUloguAutora } from "../api/profil";
import { AuthProvider } from "../context/AuthContext";
import MojProfil from "../pages/MojProfil";

vi.mock("../api/profil", () => ({
  mojProfil: vi.fn(),
  izmeniProfil: vi.fn(),
  postaviSliku: vi.fn(),
  zatraziUloguAutora: vi.fn(),
  urlSlike: (slika) => `/uploads/${slika}`,
}));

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
  expect(zaglavlje.querySelector("img")).toHaveAttribute("src", "/uploads/nova.png");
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

import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, expect, it, vi } from "vitest";
import App from "../App";
import * as authApi from "../api/auth";
import { api, uzmiToken } from "../api/klijent";
import { AuthProvider } from "../context/AuthContext";

vi.mock("../api/auth");
vi.mock("../api/lokacije", () => ({
  sacuvaneLokacije: () => [],
  sveLokacije: async () => [],
  urlSlikeLokacije: () => null,
}));

const RIBOLOVAC = { id: 2, ime: "Pera", prezime: "Perić", uloga: "ribolovac" };

function prikazi(putanja) {
  render(
    <MemoryRouter initialEntries={[putanja]}>
      <AuthProvider>
        <App />
      </AuthProvider>
    </MemoryRouter>
  );
  return userEvent.setup();
}

async function popuni(korisnik, email = "pera@primer.rs") {
  await korisnik.type(screen.getByLabelText("Email"), email);
  await korisnik.type(screen.getByLabelText("Lozinka"), "Lozinka123");
  await korisnik.click(screen.getByRole("button", { name: "Prijavi se" }));
}

beforeEach(() => {
  vi.resetAllMocks();
  authApi.trenutniKorisnik.mockResolvedValue(RIBOLOVAC);
});

it("ne šalje praznu prijavu", async () => {
  const korisnik = prikazi("/prijava");
  await korisnik.click(screen.getByRole("button", { name: "Prijavi se" }));

  expect(screen.getByText("Unesite email.")).toBeInTheDocument();
  expect(authApi.prijavi).not.toHaveBeenCalled();
});

it("lozinka može da se prikaže i ponovo sakrije", async () => {
  const korisnik = prikazi("/prijava");
  const lozinka = screen.getByLabelText("Lozinka");

  await korisnik.click(screen.getByRole("button", { name: "Prikaži unos" }));
  expect(lozinka).toHaveAttribute("type", "text");
  await korisnik.click(screen.getByRole("button", { name: "Sakrij unos" }));
  expect(lozinka).toHaveAttribute("type", "password");
});

it("posle prijave čuva token i prikazuje korisnika", async () => {
  authApi.prijavi.mockResolvedValue({ token: "abc", korisnik: RIBOLOVAC });
  await popuni(prikazi("/prijava"));

  expect(await screen.findByRole("button", { name: "Odjavi se" })).toBeInTheDocument();
  expect(uzmiToken()).toBe("abc");
});

it("prikazuje preostale pokušaje", async () => {
  authApi.prijavi.mockRejectedValue({ status: 401, greska: "Pogrešan email ili lozinka.", preostalo_pokusaja: 2 });
  await popuni(prikazi("/prijava"));

  expect(await screen.findByRole("alert")).toHaveTextContent("Pogrešan email ili lozinka. Preostalo pokušaja: 2.");
});

it("kod blokade prikazuje preostalo vreme i isključuje dugme", async () => {
  authApi.prijavi.mockRejectedValue({ status: 429, preostalo_sekundi: 900 });
  await popuni(prikazi("/prijava"));

  expect(await screen.findByRole("alert")).toHaveTextContent(/Blokirani ste još 1[45] min/);
  expect(screen.getByRole("button", { name: "Prijavi se" })).toBeDisabled();
});

it("neprijavljenog sa zaštićene rute vodi na prijavu", () => {
  prikazi("/profil");
  expect(screen.getByRole("heading", { name: "Prijava" })).toBeInTheDocument();
});

it("ribolovac ne vidi admin stranicu", async () => {
  localStorage.setItem("token", "abc");
  authApi.trenutniKorisnik.mockResolvedValue(RIBOLOVAC);
  prikazi("/admin/korisnici");

  expect(await screen.findByText("Nemate pristup")).toBeInTheDocument();
});

it("odjava briše token", async () => {
  localStorage.setItem("token", "abc");
  authApi.trenutniKorisnik.mockResolvedValue(RIBOLOVAC);
  authApi.odjavi.mockResolvedValue(null);
  const korisnik = prikazi("/");
  await korisnik.click(await screen.findByRole("button", { name: "Odjavi se" }));

  expect(await screen.findByRole("heading", { name: "Prijava" })).toBeInTheDocument();
  expect(uzmiToken()).toBeNull();
});

it("istekao token odjavljuje korisnika", async () => {
  localStorage.setItem("token", "abc");
  authApi.trenutniKorisnik.mockResolvedValue(RIBOLOVAC);
  prikazi("/");
  await screen.findByRole("button", { name: "Odjavi se" });

  await expect(
    api.get("/x", { adapter: async (config) => Promise.reject({ config, response: { status: 401 } }) })
  ).rejects.toBeTruthy();

  expect(await screen.findByRole("link", { name: "Prijava" })).toBeInTheDocument();
  expect(uzmiToken()).toBeNull();
});

it("nova uloga se vidi u meniju posle promene stranice", async () => {
  localStorage.setItem("token", "abc");
  const korisnik = prikazi("/nepostojeca");
  await screen.findByText("ribolovac");
  expect(screen.queryByRole("link", { name: "Moje lokacije" })).not.toBeInTheDocument();

  authApi.trenutniKorisnik.mockResolvedValue({ ...RIBOLOVAC, uloga: "autor" });
  await korisnik.click(screen.getByRole("link", { name: "Ribolovne lokacije" }));

  expect(await screen.findByRole("link", { name: "Moje lokacije" })).toBeInTheDocument();
});

it("nova uloga se vidi kad se korisnik vrati na prozor", async () => {
  localStorage.setItem("token", "abc");
  prikazi("/");
  await screen.findByText("ribolovac");

  authApi.trenutniKorisnik.mockResolvedValue({ ...RIBOLOVAC, uloga: "autor" });
  fireEvent.focus(window);

  expect(await screen.findByRole("link", { name: "Moje lokacije" })).toBeInTheDocument();
});

it("odgovor koji stigne posle odjave ne vraća korisnika", async () => {
  localStorage.setItem("token", "abc");
  authApi.odjavi.mockResolvedValue(null);
  const korisnik = prikazi("/");
  await screen.findByText("ribolovac");

  let zavrsi;
  authApi.trenutniKorisnik.mockReturnValue(new Promise((r) => { zavrsi = r; }));
  fireEvent.focus(window);
  await korisnik.click(screen.getByRole("button", { name: "Odjavi se" }));
  zavrsi(RIBOLOVAC);

  expect(await screen.findByRole("heading", { name: "Prijava" })).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Odjavi se" })).not.toBeInTheDocument();
});

import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, expect, it, vi } from "vitest";
import App from "../App";
import * as authApi from "../api/auth";
import { api, uzmiToken } from "../api/klijent";
import { AuthProvider } from "../context/AuthContext";

vi.mock("../api/auth");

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

beforeEach(() => vi.resetAllMocks());

it("ne šalje praznu prijavu", async () => {
  const korisnik = prikazi("/prijava");
  await korisnik.click(screen.getByRole("button", { name: "Prijavi se" }));

  expect(screen.getByText("Unesite email.")).toBeInTheDocument();
  expect(authApi.prijavi).not.toHaveBeenCalled();
});

it("posle prijave čuva token i prikazuje korisnika", async () => {
  authApi.prijavi.mockResolvedValue({ token: "abc", korisnik: RIBOLOVAC });
  await popuni(prikazi("/prijava"));

  expect(await screen.findByText("Dobro došli, Pera")).toBeInTheDocument();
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
  await screen.findByText("Dobro došli, Pera");

  await expect(
    api.get("/x", { adapter: async (config) => Promise.reject({ config, response: { status: 401 } }) })
  ).rejects.toBeTruthy();

  expect(await screen.findByRole("link", { name: "Prijava" })).toBeInTheDocument();
  expect(uzmiToken()).toBeNull();
});

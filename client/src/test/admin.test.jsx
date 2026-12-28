import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import App from "../App";
import { posaljiZahtev, sacuvajToken } from "../api/klijent";
import { AuthProvider } from "../context/AuthContext";

vi.mock("../api/klijent", async (original) => ({ ...(await original()), posaljiZahtev: vi.fn() }));

const IZVESTAJ = "/api/admin/reports/abc";
let odgovori;

async function prikazi(uloga = "admin") {
  sacuvajToken("token");
  odgovori["GET /api/users/me"] = { id: 1, ime: "Ana", prezime: "Savić", uloga };
  render(
    <MemoryRouter initialEntries={["/admin"]}>
      <AuthProvider><App /></AuthProvider>
    </MemoryRouter>
  );
  await sacekaj(0);
}

const sacekaj = (ms) => act(() => vi.advanceTimersByTimeAsync(ms));

async function klikni(naziv) {
  fireEvent.click(screen.getByRole("button", { name: naziv }));
  await sacekaj(0);
}

beforeEach(() => {
  vi.useFakeTimers();
  odgovori = {
    "GET /api/admin/stats": { korisnici: 5, autori: 2, ribolovci: 3, lokacije: 6 },
    "GET /api/admin/role-requests": [
      { id: 1, ime: "Mika Mikić", email: "mika@primer.rs", status: "na_cekanju", datum_zahteva: "2026-12-15T18:30:00+00:00" },
      { id: 2, ime: "Ana Savić", email: "ana@primer.rs", status: "odobren", datum_zahteva: "2026-12-14T18:30:00+00:00" },
    ],
    "POST /api/admin/reports": { report_id: "abc", status: "u_obradi" },
    [`GET ${IZVESTAJ}`]: { report_id: "abc", status: "u_obradi" },
    [`GET ${IZVESTAJ}/pdf`]: new Blob(["%PDF"]),
  };
  posaljiZahtev.mockReset().mockImplementation(async (metoda, putanja) => {
    const odgovor = odgovori[`${metoda} ${putanja}`];
    if (!odgovor || odgovor.greska) throw odgovor || { status: 404 };
    return odgovor;
  });
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

it("prikazuje broj korisnika i lokacija", async () => {
  await prikazi();
  for (const [naziv, broj] of [["Ukupno korisnika", "5"], ["Autori", "2"], ["Ribolovci", "3"], ["Lokacije", "6"]]) {
    expect(screen.getByText(naziv, { selector: "dt" }).nextSibling).toHaveTextContent(broj);
  }
});

it("na pregledu su samo zahtevi koji čekaju odluku", async () => {
  await prikazi();
  const zahtevi = screen.getByRole("heading", { name: "Zahtevi na čekanju" }).closest("section");
  expect(within(zahtevi).getAllByRole("listitem")).toHaveLength(1);
  expect(zahtevi).toHaveTextContent("Mika Mikić");
  expect(within(zahtevi).getByRole("link", { name: "Svi zahtevi" })).toHaveAttribute("href", "/admin/zahtevi");
});

it("greška kod zahteva ne sakriva statistiku", async () => {
  odgovori["GET /api/admin/role-requests"] = { greska: "Zahtevi trenutno nisu dostupni." };
  await prikazi();
  expect(screen.getByText("Ukupno korisnika").nextSibling).toHaveTextContent("5");
  expect(screen.getByRole("alert")).toHaveTextContent("Zahtevi trenutno nisu dostupni.");
  expect(screen.queryByText("Nema zahteva koji čekaju odluku.")).not.toBeInTheDocument();
});

it("greška kod statistike ne sakriva zahteve", async () => {
  odgovori["GET /api/admin/stats"] = { greska: "Statistika trenutno nije dostupna." };
  await prikazi();
  expect(screen.getByRole("alert")).toHaveTextContent("Statistika trenutno nije dostupna.");
  expect(screen.getByText("Mika Mikić")).toBeInTheDocument();
});

it("ne prikazuje pregled korisniku koji nije admin", async () => {
  await prikazi("autor");
  expect(screen.getByRole("heading", { name: "Nemate pristup" })).toBeInTheDocument();
});

it("prati izveštaj dok nije gotov i preuzima PDF", async () => {
  URL.createObjectURL = vi.fn(() => "blob:pdf");
  URL.revokeObjectURL = vi.fn();
  const klik = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
  await prikazi();

  await klikni("Generiši izveštaj");
  await sacekaj(2000);
  expect(screen.getByText("Izveštaj je u obradi…")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Generiši izveštaj" })).toBeDisabled();

  odgovori[`GET ${IZVESTAJ}`] = { report_id: "abc", status: "gotov" };
  await sacekaj(2000);
  expect(screen.queryByText("Izveštaj je u obradi…")).not.toBeInTheDocument();
  await klikni("Preuzmi PDF");

  expect(URL.createObjectURL).toHaveBeenCalledWith(odgovori[`GET ${IZVESTAJ}/pdf`]);
  expect(klik).toHaveBeenCalledOnce();
  await sacekaj(10000);
  expect(posaljiZahtev.mock.calls.filter(([, putanja]) => putanja === IZVESTAJ)).toHaveLength(2);
});

it("prikazuje grešku kad izveštaj ne uspe", async () => {
  odgovori[`GET ${IZVESTAJ}`] = { report_id: "abc", status: "greska" };
  await prikazi();

  await klikni("Generiši izveštaj");
  await sacekaj(2000);

  expect(screen.getByRole("alert")).toHaveTextContent("Izveštaj nije napravljen. Pokušajte ponovo.");
  expect(screen.getByRole("button", { name: "Generiši izveštaj" })).toBeEnabled();
  expect(screen.queryByRole("button", { name: "Preuzmi PDF" })).not.toBeInTheDocument();
});

it("prikazuje poruku servera kad statistika nije dostupna", async () => {
  odgovori["GET /api/admin/stats"] = { greska: "Server trenutno nije dostupan." };
  await prikazi();
  expect(screen.getByRole("alert")).toHaveTextContent("Server trenutno nije dostupan.");
});

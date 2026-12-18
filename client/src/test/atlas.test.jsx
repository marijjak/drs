import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, expect, it, vi } from "vitest";
import App from "../App";
import { posaljiZahtev } from "../api/klijent";
import { AuthProvider } from "../context/AuthContext";
import { oblikVode, opisVode, polje } from "../utils/karta";
import { PRAZNI_FILTERI, brojLokacija, filtriraj, koraci } from "../utils/pretraga";

vi.mock("../api/klijent", async (original) => ({ ...(await original()), posaljiZahtev: vi.fn() }));

const OSNOVA = {
  autor_id: 2, autor: "Milan Jovanović", sezona: "leto", doba_dana: "jutro", trajanje_izleta: "4 sata",
  broj_ribolovaca: 2, oprema_mamci: "Crvi.", tehnika: "1. Baci.\n2. Čekaj.", nocni_ribolov: false, besplatno: false,
  za_decu: false, potrebna_dozvola: true, slika: null, datum_kreiranja: "2026-12-17T10:00:00+00:00",
};
const TISA = { ...OSNOVA, id: 1, naziv: "Tisa kod Titela", tip_vode: "reka", latitude: 45.205, longitude: 20.313, ciljne_ribe: ["smuđ", "štuka"], tezina: "srednji" };
const PALIC = { ...OSNOVA, id: 2, naziv: "Palićko jezero", tip_vode: "Jezero", latitude: 46.0953, longitude: 19.756, ciljne_ribe: ["šaran"], tezina: "početnik", za_decu: true };
const MORE = { ...OSNOVA, id: 3, naziv: "Uvala Lučice", tip_vode: "more", latitude: 42.16, longitude: 18.5, ciljne_ribe: ["orada"], tezina: "napredni" };
const KANAL = { ...OSNOVA, id: 4, naziv: "Mali bački kanal u Novom Sadu", tip_vode: "kanal", latitude: 45.2809, longitude: 19.8231, ciljne_ribe: ["babuška"], tezina: "početnik" };
const SVE = [TISA, PALIC, MORE];

function prikazi(putanja = "/") {
  render(
    <MemoryRouter initialEntries={[putanja]}>
      <AuthProvider><App /></AuthProvider>
    </MemoryRouter>
  );
  return userEvent.setup();
}

const nazivi = () => within(screen.getByRole("list", { name: "Lokacije" })).getAllByRole("heading", { level: 2 }).map((h) => h.textContent);

beforeEach(() => {
  posaljiZahtev.mockReset().mockImplementation(async (_, putanja) => {
    if (putanja === "/api/locations") return { lokacije: SVE };
    const l = SVE.find((x) => putanja === `/api/locations/${x.id}`);
    if (!l) throw { status: 404, greska: "Lokacija ne postoji." };
    return l;
  });
});

it.each([
  [{ q: "smudj" }, [1]], [{ q: "smud" }, [1]], [{ q: "SARAN" }, [2]], [{ q: "subotica" }, [2]], [{ q: "tisa štuka" }, [1]],
  [{ voda: "jezero" }, [2]], [{ riba: "Šaran" }, [2]], [{ tezina: "srednji" }, [1]], [{ deca: "da" }, [2]],
  [{ q: "tisa", deca: "da" }, []], [{}, [1, 2, 3]],
])("filter %j", (izmena, ocekivano) => {
  expect(filtriraj(SVE, { ...PRAZNI_FILTERI, ...izmena }).map((l) => l.id)).toEqual(ocekivano);
});

it("polje na karti, opis vode i množina", () => {
  expect(polje(46.0953, 19.756)).toBe("B1");
  expect(polje(42.7111, 22.3425)).toBe("E6");
  expect(polje(60, 10)).toBeNull();
  expect(opisVode(TISA)).toBe("Reka kod Titela");
  expect(opisVode(PALIC)).toBe("Jezero, 7 km od Subotice");
  expect(opisVode({ ...MORE, latitude: 0, longitude: 0 })).toBe("More");
  expect(koraci("1. Pretraži obalu ispod vrba.\r\n2) Vodi polako.\n\nBez broja")).toEqual(["Pretraži obalu ispod vrba.", "Vodi polako.", "Bez broja"]);
  expect([1, 2, 5, 12, 21, 22].map(brojLokacija)).toEqual([
    "1 lokacija", "2 lokacije", "5 lokacija", "12 lokacija", "21 lokacija", "22 lokacije",
  ]);
});

it("pretraga, detalj i povratak čuvaju filter i izbor", async () => {
  const osoba = prikazi();
  await screen.findByText("3 lokacije");
  await osoba.type(screen.getByLabelText("Voda, mesto ili riba"), "saran");
  expect(screen.getByRole("status")).toHaveTextContent("1 od 3 mesta");

  await osoba.click(screen.getByRole("link", { name: "Otvori detalje: Palićko jezero" }));
  expect(await screen.findByRole("heading", { level: 1, name: "Palićko jezero" })).toBeInTheDocument();
  expect(screen.getByText("Pogodno za decu")).toBeInTheDocument();
  expect(screen.queryByText("Može i noću")).not.toBeInTheDocument();

  await osoba.click(screen.getByRole("link", { name: "Nazad na listu" }));
  expect(screen.getByLabelText("Voda, mesto ili riba")).toHaveValue("saran");
  expect(nazivi()).toEqual(["Palićko jezero"]);
  expect(screen.getByRole("button", { name: "Palićko jezero, polje B1" })).toHaveAttribute("aria-pressed", "true");
});

it("prvi rezultat je izabran, a izbor na karti i u indeksu pokazuje isto mesto", async () => {
  const osoba = prikazi();
  await screen.findByText("3 lokacije");
  expect(screen.getByRole("button", { name: "Tisa kod Titela" })).toHaveAttribute("aria-expanded", "true");
  expect(screen.getByText("1 van okvira karte.", { exact: false })).toBeInTheDocument();

  await osoba.click(screen.getByRole("button", { name: "Palićko jezero, polje B1" }));
  await osoba.unhover(screen.getByRole("button", { name: "Palićko jezero, polje B1" }));
  expect(document.querySelector("#lokacija-2")).toHaveClass("aktivan", "izabran");
  expect(document.querySelector("#lokacija-1")).not.toHaveClass("aktivan");
  expect(screen.getAllByRole("link", { name: /Palićko jezero/ })).toHaveLength(2);
  const pregled = screen.getByRole("region", { name: "Izabrano mesto: Palićko jezero" });
  expect(within(pregled).getByText("Šaran")).toBeInTheDocument();
  expect(within(pregled).getByText("Leto · jutro")).toBeInTheDocument();
  expect(document.querySelector(".oznaka.aktivna")).toHaveClass("jezero");

  await osoba.click(screen.getByRole("button", { name: "Uvala Lučice" }));
  expect(screen.getByRole("link", { name: "Otvori detalje: Uvala Lučice" })).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Palićko jezero, polje B1" })).toHaveAttribute("aria-pressed", "false");
});

it("dva mesta u polju B2 imaju svaki svoju oznaku, sa strane koja ne pokriva drugo mesto", async () => {
  posaljiZahtev.mockImplementation(async () => ({ lokacije: [KANAL, TISA] }));
  const osoba = prikazi();
  await screen.findByText("2 lokacije");
  const oznaka = () => document.querySelector(".oznaka.aktivna");

  expect(oznaka()).toHaveTextContent("Mali bački kanal u Novom Sadu");
  expect(oznaka()).toHaveClass("levo");
  await osoba.click(screen.getByRole("button", { name: "Tisa kod Titela" }));
  await osoba.unhover(screen.getByRole("button", { name: "Tisa kod Titela" }));
  expect(oznaka()).toHaveTextContent("Tisa kod Titela");
  expect(oznaka()).not.toHaveClass("levo");
  expect(oznaka()).toHaveClass("reka");
  expect(screen.getByRole("region", { name: "Izabrano mesto: Tisa kod Titela" })).toHaveTextContent("Smuđ, štuka");
  expect(document.querySelectorAll(".oznaka a")).toHaveLength(1);
  expect(document.querySelector(".karta-kolone .aktivno")).toHaveTextContent("B");
  expect(document.querySelector(".karta-redovi .aktivno")).toHaveTextContent("2");
});

it("dodatni filteri su skriveni dok se ne otvore, osim kad su već uključeni", async () => {
  const osoba = prikazi();
  await screen.findByText("3 lokacije");
  expect(screen.getByLabelText("Sezona")).not.toBeVisible();
  await osoba.click(screen.getByRole("button", { name: "Još filtera" }));
  await osoba.selectOptions(screen.getByLabelText("Težina"), "srednji");
  expect(screen.getByRole("status")).toHaveTextContent("1 od 3 mesta");
  expect(screen.getByRole("button", { name: "Još filtera (1)" })).toHaveAttribute("aria-expanded", "true");
});

it.each([
  ["reka", "reka"], ["Rečica", "reka"], ["potok", "reka"], ["Jezero", "jezero"], ["akumulaciono jezero", "jezero"],
  ["šljunčara", "jezero"], ["bara", "jezero"], ["kanal DTD", "kanal"], ["more", "ostalo"], ["", "ostalo"],
])("tip vode %j dobija oznaku %s", (tip, oblik) => {
  expect(oblikVode(tip)).toBe(oblik);
});

it("greška servera na listi daje poruku i ponovni pokušaj", async () => {
  posaljiZahtev.mockRejectedValueOnce({ greska: "Server trenutno nije dostupan." });
  const osoba = prikazi();
  expect(await screen.findByRole("alert")).toHaveTextContent("Server trenutno nije dostupan.");
  await osoba.click(screen.getByRole("button", { name: "Učitaj ponovo" }));
  expect(await screen.findByText("3 lokacije")).toBeInTheDocument();
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
});

it("prazna baza ne prikazuje kartu ni filtere bez razloga", async () => {
  posaljiZahtev.mockImplementation(async () => ({ lokacije: [] }));
  prikazi();
  expect(await screen.findByText("Još niko nije upisao lokaciju.")).toBeInTheDocument();
  expect(screen.queryByRole("list", { name: "Lokacije" })).not.toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Prikaži sve lokacije" })).not.toBeInTheDocument();
});

it("prazan rezultat nudi povratak na sve lokacije", async () => {
  const osoba = prikazi("/?q=kečiga");
  await osoba.click(await screen.findByRole("button", { name: "Prikaži sve lokacije" }));
  expect(screen.getByText("3 lokacije")).toBeInTheDocument();
});

it("detalj odmah daje podatke za odluku i terensku belešku", async () => {
  posaljiZahtev.mockImplementation(async () => ({ ...TISA, slika: "a.jpg", tehnika: "1. Pretraži obalu ispod vrba.\n2. Vodi polako." }));
  prikazi("/lokacije/1");
  const naslov = await screen.findByRole("heading", { level: 1, name: "Tisa kod Titela" });
  const podaci = within(naslov.closest("header")).getAllByRole("listitem").map((li) => li.textContent);
  expect(podaci).toEqual(["Smuđ, štuka", "Leto · jutro", "Potrebna dozvola"]);
  expect(screen.getByText("Polje", { exact: false }).closest(".sifra")).toHaveTextContent("B2");
  const zaIzlazak = screen.getByRole("heading", { name: "Za izlazak" }).closest("section");
  expect(within(zaIzlazak).getByText("Savet sa terena").closest("p")).toHaveTextContent("Pretraži obalu ispod vrba.");
  expect(naslov.closest(".lokacija-glava").querySelector("iframe")).toHaveAttribute("title", "Karta okoline: Tisa kod Titela");
  const tehnika = screen.getByRole("heading", { name: "Tehnika" }).closest("section");
  expect(within(tehnika).getAllByRole("listitem")).toHaveLength(2);
  expect(screen.getByRole("img", { name: "Tisa kod Titela" })).toBeInTheDocument();
  expect(screen.queryByRole("link", { name: "Izmeni u mojim lokacijama" })).not.toBeInTheDocument();
});

it("nepostojeća lokacija vodi nazad na listu", async () => {
  prikazi("/lokacije/99");
  expect(await screen.findByText("Ova lokacija više ne postoji")).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Nazad na listu" })).toHaveAttribute("href", "/");
});

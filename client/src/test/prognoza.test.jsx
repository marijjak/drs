import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { posaljiZahtev } from "../api/klijent";
import Prognoza from "../components/Prognoza";
import { grupaVremena, nazivDana, opisVremena, pravacVetra } from "../utils/prognoza";

vi.mock("../api/klijent", () => ({ posaljiZahtev: vi.fn(), API_URL: "" }));

const DAN = {
  datum: "2026-12-28", temp_min: -0.2, temp_max: 5.2, vetar_kmh: 9.7, vetar_pravac: 322, pritisak_hpa: 1018.9,
  promena_pritiska: -2.4, padavine_mm: 1.2, kod_vremena: 61, ocena: 79, kategorija: "povoljni", preporuka: "Uslovi su dobri.",
};
const PROGNOZA = {
  preuzeto: "2026-12-28T08:00:00+00:00", zastarelo: false, napomena: null,
  dani: [
    DAN,
    { ...DAN, datum: "2026-12-29", ocena: 55, kategorija: "umereni", preporuka: "Duva jači vetar." },
    { ...DAN, datum: "2026-12-30", ocena: 20, kategorija: "nepovoljni", preporuka: "Ne idite na vodu." },
  ],
};
const U_OBRADI = { status: "u_obradi" };

beforeEach(() => {
  vi.useFakeTimers({ now: new Date(2026, 11, 28, 12) });
  posaljiZahtev.mockReset();
});

afterEach(() => vi.useRealTimers());

const prodji = (ms = 0) => act(() => vi.advanceTimersByTimeAsync(ms));

async function prikazi() {
  render(<Prognoza idLokacije={1} />);
  await prodji();
}

const dani = () => within(screen.getByRole("list")).getAllByRole("listitem");

it("prikazuje ocenu, kategoriju, preporuku i vreme za svaki dan", async () => {
  posaljiZahtev.mockResolvedValue(PROGNOZA);
  await prikazi();

  expect(posaljiZahtev).toHaveBeenCalledWith("GET", "/api/locations/1/forecast");
  expect(dani().map((d) => within(d).getByRole("heading").textContent)).toEqual([
    "Danas 28. decembar", "Sutra 29. decembar", "Sreda 30. decembar",
  ]);
  const [prvi, drugi, treci] = dani();
  for (const tekst of ["79 od 100", "Povoljni uslovi", "Uslovi su dobri.", "Kiša", "5 °C", "10 km/h, SZ", "1.019 hPa", "1,2 mm"]) {
    expect(prvi).toHaveTextContent(tekst);
  }
  expect(drugi).toHaveTextContent("Umereni uslovi");
  expect(treci).toHaveTextContent("Nepovoljni uslovi");
});

it("crtež vremena prati kod iz prognoze", () => {
  expect([0, 2, 3, 45, 51, 61, 71, 80, 85, 95].map(grupaVremena)).toEqual([
    "vedro", "promenljivo", "oblacno", "magla", "kisa", "kisa", "sneg", "kisa", "sneg", "grmljavina",
  ]);
});

it("dok se ocene računaju pita ponovo na 2 sekunde", async () => {
  posaljiZahtev.mockResolvedValueOnce(U_OBRADI).mockResolvedValueOnce(U_OBRADI).mockResolvedValue(PROGNOZA);
  await prikazi();
  expect(screen.getByRole("status")).toHaveTextContent("Računamo ocene");

  await prodji(2000);
  expect(screen.queryByRole("list")).not.toBeInTheDocument();
  await prodji(2000);
  expect(dani()).toHaveLength(3);
  await prodji(10000);
  expect(posaljiZahtev).toHaveBeenCalledTimes(3);
});

it("ne pita zauvek", async () => {
  posaljiZahtev.mockResolvedValue(U_OBRADI);
  await prikazi();
  await prodji(60000);
  expect(posaljiZahtev).toHaveBeenCalledTimes(15);
  expect(screen.getByText(/još priprema/)).toBeInTheDocument();
});

it("napuštena stranica više ne šalje zahteve", async () => {
  posaljiZahtev.mockResolvedValue(U_OBRADI);
  const { unmount } = render(<Prognoza idLokacije={1} />);
  await prodji();
  unmount();
  await prodji(10000);
  expect(posaljiZahtev).toHaveBeenCalledTimes(1);
});

it("zastarela prognoza ima napomenu, a prošli dani se ne prikazuju", async () => {
  posaljiZahtev.mockResolvedValue({
    ...PROGNOZA, zastarelo: true, napomena: "Podaci možda nisu aktuelni.",
    dani: [{ ...DAN, datum: "2026-12-27" }, ...PROGNOZA.dani],
  });
  await prikazi();
  expect(screen.getByRole("status")).toHaveTextContent("Podaci možda nisu aktuelni.");
  expect(dani()).toHaveLength(3);
});

it("kad prognoza nije dostupna prikazuje poruku i može da se pokuša ponovo", async () => {
  posaljiZahtev.mockRejectedValueOnce({ status: 503, greska: "Prognoza trenutno nije dostupna." }).mockResolvedValue(PROGNOZA);
  await prikazi();
  expect(screen.getByText("Prognoza trenutno nije dostupna.")).toBeInTheDocument();

  fireEvent.click(screen.getByRole("button", { name: "Pokušaj ponovo" }));
  await prodji();
  expect(dani()).toHaveLength(3);
  expect(screen.queryByText("Prognoza trenutno nije dostupna.")).not.toBeInTheDocument();
});

describe("pomoćne funkcije", () => {
  it.each([[0, "S"], [22, "S"], [23, "SI"], [90, "I"], [180, "J"], [270, "Z"], [337, "SZ"], [338, "S"], [360, "S"]])(
    "vetar od %i stepeni je %s", (stepeni, oznaka) => expect(pravacVetra(stepeni).oznaka).toBe(oznaka));

  it.each([[0, "Vedro"], [1, "Delimično oblačno"], [3, "Oblačno"], [45, "Magla"], [53, "Rosulja"], [65, "Kiša"], [75, "Sneg"],
    [81, "Pljuskovi"], [86, "Snežni pljuskovi"], [95, "Grmljavina"]])(
    "kod %i je %s", (kod, opis) => expect(opisVremena(kod)).toBe(opis));

  it("prošli dan nije ni danas ni sutra", () => expect(nazivDana("2026-12-27")).toBe("nedelja"));
});

import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, expect, it, vi } from "vitest";
import { posaljiZahtev } from "../api/klijent";
import Komentari from "../components/Komentari";
import Popularne from "../components/Popularne";
import Autor from "../pages/Autor";

vi.mock("../api/klijent", () => ({ posaljiZahtev: vi.fn(), API_URL: "" }));
beforeEach(() => posaljiZahtev.mockReset());

it("gost čita komentare bez forme", async () => {
  posaljiZahtev.mockResolvedValue({ komentari: [] });
  render(<MemoryRouter><Komentari id={1} /></MemoryRouter>);
  await screen.findByText("Još nema komentara.");
  expect(screen.queryByText("Objavi komentar")).toBeNull();
});

it("ribolovac šalje komentar tek posle validacije", async () => {
  posaljiZahtev.mockResolvedValueOnce({ komentari: [] }).mockResolvedValueOnce({
    id: 3, korisnik: "Ana", naslov: "Mamac", tekst: "Kukuruz", datum: "2026-01-01",
  });
  render(<Komentari id={5} korisnik={{ uloga: "ribolovac" }} />);
  const dugme = await screen.findByText("Objavi komentar");
  fireEvent.click(dugme);
  expect(screen.getByText("Unesite naslov.")).toBeInTheDocument();
  expect(posaljiZahtev).toHaveBeenCalledTimes(1);
  fireEvent.change(screen.getByLabelText("Naslov"), { target: { value: "Mamac" } });
  fireEvent.change(screen.getByLabelText("Tekst komentara"), { target: { value: "Kukuruz" } });
  fireEvent.click(dugme);
  await screen.findByRole("heading", { name: "Mamac" });
  expect(posaljiZahtev).toHaveBeenLastCalledWith("POST", "/api/locations/5/comments",
    { naslov: "Mamac", tekst: "Kukuruz" });
});

it("popularno mesto vodi na detalje", async () => {
  posaljiZahtev.mockResolvedValue({ lokacije: [{ id: 5, naziv: "Tisa", broj_omiljenih: 2 }] });
  render(<MemoryRouter><Popularne linkDo={l => ({ to: "/lokacije/" + l.id })} /></MemoryRouter>);
  expect(await screen.findByText("Tisa")).toHaveAttribute("href", "/lokacije/5");
});

it("profil prikazuje rekord i link na lokaciju", async () => {
  posaljiZahtev.mockResolvedValue({ ime: "Ana", prezime: "Ilić", datum_pridruzivanja: "2026-01-01",
    najveci_ulov: { vrsta: "som", tezina_kg: 7 }, lokacije: [{ id: 5, naziv: "Tisa" }] });
  render(<MemoryRouter initialEntries={["/autori/3"]}><Routes>
    <Route path="/autori/:id" element={<Autor />} />
  </Routes></MemoryRouter>);
  await screen.findByText("som · 7 kg");
  expect(screen.getByRole("link", { name: /Tisa/ })).toHaveAttribute("href", "/lokacije/5");
});

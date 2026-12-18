import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { posaljiZahtev } from "../api/klijent";
import MojeLokacije from "../pages/MojeLokacije";

vi.mock("../api/klijent", () => ({ posaljiZahtev: vi.fn(), API_URL: "" }));

it("autor menja vrste riba i proverava koordinate i broj ribolovaca", async () => {
  const lokacija = {
    id: 8, slika: "tisa.jpg", naziv: "Tisa", tip_vode: "reka", sezona: "leto", doba_dana: "jutro",
    trajanje_izleta: "2 sata", latitude: 45, longitude: 20, broj_ribolovaca: 2,
    ciljne_ribe: ["som"], tezina: "srednji", tehnika: "plovak", oprema_mamci: "crvi",
  };
  posaljiZahtev.mockResolvedValueOnce({ lokacije: [lokacija] }).mockResolvedValueOnce(lokacija);
  render(<MojeLokacije />);
  fireEvent.click(await screen.findByText("Izmeni"));
  const sirina = screen.getByLabelText("Geografska širina");
  const broj = screen.getByLabelText("Broj ribolovaca");
  fireEvent.change(sirina, { target: { value: "91" } });
  fireEvent.change(broj, { target: { value: "1.5" } });
  expect(sirina).toBeInvalid();
  expect(broj).toBeInvalid();
  fireEvent.change(sirina, { target: { value: "45.12" } });
  fireEvent.change(broj, { target: { value: "3" } });
  const riba = screen.getByLabelText("Ciljne ribe");
  fireEvent.change(riba, { target: { value: "šaran" } });
  fireEvent.keyDown(riba, { key: "Enter" });
  fireEvent.click(screen.getByText("Sačuvaj"));
  await screen.findByText("Izmeni");
  expect(posaljiZahtev).toHaveBeenCalledWith("put", "/api/locations/8",
    expect.objectContaining({ latitude: 45.12, broj_ribolovaca: 3, ciljne_ribe: ["som", "šaran"] }));
});

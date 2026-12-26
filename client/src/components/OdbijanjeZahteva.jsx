import { useState } from "react";
import Polje from "./Polje";

const MAX_RAZLOG = 500;

// Funkcija odbij vraća poruku o grešci, ili null kad je zahtev odbijen.
export default function OdbijanjeZahteva({ ime, odbij, naOtkazi }) {
  const [razlog, setRazlog] = useState("");
  const [greska, setGreska] = useState("");

  async function posalji(e) {
    e.preventDefault();
    if (!razlog.trim()) {
      setGreska("Za odbijanje zahteva mora se navesti razlog.");
      return;
    }
    setGreska(await odbij(razlog.trim()) || "");
  }

  return (
    <div className="modal-pozadina">
      <form className="modal" role="dialog" aria-modal="true" aria-labelledby="odbijanje-naslov" noValidate onSubmit={posalji}>
        <h3 id="odbijanje-naslov">Odbijanje zahteva: {ime}</h3>
        <Polje naziv="Razlog odbijanja (obavezno)" viseredno rows={4} maxLength={MAX_RAZLOG} autoFocus
          value={razlog} greska={greska} onChange={(e) => setRazlog(e.target.value)} />
        <div className="akcije">
          <button>Odbij zahtev</button>
          <button type="button" className="sekundarno" onClick={naOtkazi}>Otkaži</button>
        </div>
      </form>
    </div>
  );
}

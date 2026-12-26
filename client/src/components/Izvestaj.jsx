import { useEffect, useState } from "react";
import { napraviIzvestaj, preuzmiIzvestaj, stanjeIzvestaja } from "../api/admin";

const RAZMAK_PROVERE = 2000;

export default function Izvestaj() {
  const [izvestaj, setIzvestaj] = useState(null);
  const [greska, setGreska] = useState("");
  const uObradi = izvestaj?.status === "u_obradi";

  // Svaki odgovor menja izvestaj, pa se sledeća provera zakazuje dok je status "u_obradi".
  useEffect(() => {
    if (!uObradi) return undefined;
    const tajmer = setTimeout(() => prati(() => stanjeIzvestaja(izvestaj.report_id)), RAZMAK_PROVERE);
    return () => clearTimeout(tajmer);
  }, [izvestaj, uObradi]);

  async function prati(zahtev) {
    setGreska("");
    try {
      const stanje = await zahtev();
      setIzvestaj(stanje);
      if (stanje.status === "greska") setGreska("Izveštaj nije napravljen. Pokušajte ponovo.");
    } catch (e) {
      setIzvestaj(null);
      setGreska(e.greska || "Izveštaj nije napravljen. Pokušajte ponovo.");
    }
  }

  async function preuzmi() {
    setGreska("");
    try {
      await preuzmiIzvestaj(izvestaj.report_id);
    } catch (e) {
      setGreska(e.greska || "Izveštaj nije preuzet. Napravite nov.");
    }
  }

  return (
    <section aria-labelledby="izvestaj-naslov">
      <h2 id="izvestaj-naslov">PDF izveštaj</h2>
      <p className="pomoc">Top 5 autora po prosečnoj oceni, najčešće ulovljena vrsta ribe i ukupan broj ulova.</p>
      <div className="akcije">
        <button type="button" disabled={uObradi} onClick={() => prati(napraviIzvestaj)}>Generiši izveštaj</button>
        {izvestaj?.status === "gotov" && (
          <button type="button" className="sekundarno" onClick={preuzmi}>Preuzmi PDF</button>
        )}
      </div>
      <p role="status">{uObradi && "Izveštaj je u obradi…"}</p>
      {greska && <p role="alert" className="greska">{greska}</p>}
    </section>
  );
}

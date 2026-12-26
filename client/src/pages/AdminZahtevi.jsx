import { useEffect, useState } from "react";
import { odluciOZahtevu, slusajNoveZahteve, zahteviZaUlogu } from "../api/admin";
import OdbijanjeZahteva from "../components/OdbijanjeZahteva";
import { greskeSaServera } from "../utils/validacija";

const vreme = (iso) => new Date(iso).toLocaleString("sr-Latn-RS");

const izPoruke = (poruka) => ({
  id: poruka.zahtev_id, ime: poruka.ime, status: "na_cekanju", datum_zahteva: poruka.vreme, nov: true,
});

export default function AdminZahtevi() {
  const [zahtevi, setZahtevi] = useState([]);
  const [poruka, setPoruka] = useState("");
  const [greska, setGreska] = useState("");
  const [zaOdbijanje, setZaOdbijanje] = useState(null);

  useEffect(() => {
    zahteviZaUlogu().then(setZahtevi).catch(() => setGreska("Zahteve nije moguće učitati."));
    return slusajNoveZahteve((nova) => {
      setZahtevi((stari) => (stari.some((z) => z.id === nova.zahtev_id) ? stari : [izPoruke(nova), ...stari]));
    });
  }, []);

  async function odluci(zahtev, odluka, razlog) {
    setPoruka("");
    setGreska("");
    const obradjen = await odluciOZahtevu(zahtev.id, odluka, razlog);
    setZahtevi((stari) => stari.map((z) => (z.id === zahtev.id ? { ...z, ...obradjen, nov: false } : z)));
    setPoruka(`Zahtev je ${odluka}.`);
  }

  async function odobri(zahtev) {
    try {
      await odluci(zahtev, "odobren");
    } catch (e) {
      setGreska(e.greska || "Odluka nije sačuvana.");
    }
  }

  async function odbij(razlog) {
    try {
      await odluci(zaOdbijanje, "odbijen", razlog);
      setZaOdbijanje(null);
      return null;
    } catch (e) {
      return greskeSaServera(e.greske).razlog || e.greska || "Odluka nije sačuvana.";
    }
  }

  const naCekanju = zahtevi.filter((z) => z.status === "na_cekanju");
  const obradjeni = zahtevi.filter((z) => z.status !== "na_cekanju");

  return (
    <section className="kartica siroka">
      <title>Zahtevi za ulogu autora | Ribolovne lokacije</title>
      <h1>Zahtevi za ulogu autora</h1>
      {poruka && <p className="uspeh" role="status">{poruka}</p>}
      {greska && <p className="greska" role="alert">{greska}</p>}

      <h2>Na čekanju ({naCekanju.length})</h2>
      {naCekanju.length === 0 && <p>Nema novih zahteva.</p>}
      <ul className="zahtevi">
        {naCekanju.map((z) => (
          <li key={z.id}>
            {z.nov && <span className="novo">NOVO</span>}
            <span>{z.ime}{z.email && ` (${z.email})`}, {vreme(z.datum_zahteva)}</span>
            <button type="button" onClick={() => odobri(z)}>Odobri</button>
            <button type="button" className="sekundarno" onClick={() => setZaOdbijanje(z)}>Odbij</button>
          </li>
        ))}
      </ul>

      <h2>Obrađeni</h2>
      {obradjeni.length === 0 && <p>Nema obrađenih zahteva.</p>}
      <ul className="zahtevi">
        {obradjeni.map((z) => (
          <li key={z.id}>{z.ime}: {z.status}{z.razlog_odbijanja && ` (razlog: ${z.razlog_odbijanja})`}</li>
        ))}
      </ul>

      {zaOdbijanje && (
        <OdbijanjeZahteva ime={zaOdbijanje.ime} odbij={odbij} naOtkazi={() => setZaOdbijanje(null)} />
      )}
    </section>
  );
}

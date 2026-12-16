import { useEffect, useState } from "react";
import { odluciOZahtevu, slusajNoveZahteve, zahteviZaUlogu } from "../api/marija";

const NAZIV_STATUSA = { na_cekanju: "na čekanju", odobren: "odobren", odbijen: "odbijen" };

export default function AdminZahtevi() {
  const [zahtevi, setZahtevi] = useState([]);
  const [poruka, setPoruka] = useState("");
  const [odbijanje, setOdbijanje] = useState(null); // zahtev za koji je otvoren modal
  const [razlog, setRazlog] = useState("");
  const [greskaRazloga, setGreskaRazloga] = useState("");

  useEffect(() => {
    zahteviZaUlogu().then(setZahtevi).catch(() => setPoruka("Zahteve nije moguće učitati."));
    // Novi zahtevi stižu uživo preko WebSocket-a /ws/admin
    return slusajNoveZahteve((p) => {
      setZahtevi((stari) => stari.some((z) => z.id === p.zahtev_id) ? stari : [
        { id: p.zahtev_id, user_id: p.korisnik_id, ime: p.ime, status: "na_cekanju",
          datum_zahteva: p.vreme, razlog_odbijanja: null, datum_odluke: null, nov: true },
        ...stari,
      ]);
    });
  }, []);

  async function odluci(zahtev, odluka, razlogOdbijanja) {
    try {
      const azuriran = await odluciOZahtevu(zahtev.id, odluka, razlogOdbijanja);
      setZahtevi((stari) => stari.map((z) => (z.id === zahtev.id ? { ...z, ...azuriran, nov: false } : z)));
      setPoruka(odluka === "odobren" ? "Zahtev je odobren." : "Zahtev je odbijen.");
      return true;
    } catch (err) {
      const r = err.greske && err.greske.razlog;
      if (r) setGreskaRazloga([].concat(r).join(" "));
      else setPoruka(err.greska || "Odluka nije sačuvana.");
      return false;
    }
  }

  async function potvrdiOdbijanje() {
    if (!razlog.trim()) return setGreskaRazloga("Za odbijanje zahteva mora se navesti razlog.");
    if (await odluci(odbijanje, "odbijen", razlog)) setOdbijanje(null);
  }

  const naCekanju = zahtevi.filter((z) => z.status === "na_cekanju");
  const obradjeni = zahtevi.filter((z) => z.status !== "na_cekanju");

  return (
    <div>
      <h1>Zahtevi za ulogu autora</h1>
      {poruka && <p><b>{poruka}</b></p>}

      <h2>Na čekanju ({naCekanju.length})</h2>
      {naCekanju.length === 0 && <p>Nema novih zahteva.</p>}
      <ul>
        {naCekanju.map((z) => (
          <li key={z.id} style={{ marginBottom: 8 }}>
            {z.nov && <b style={{ color: "green" }}>NOVO </b>}
            {z.ime} {z.email && `(${z.email})`}, {new Date(z.datum_zahteva).toLocaleString("sr-RS")}{" "}
            <button onClick={() => odluci(z, "odobren")}>Odobri</button>{" "}
            <button onClick={() => { setOdbijanje(z); setRazlog(""); setGreskaRazloga(""); }}>Odbij</button>
          </li>
        ))}
      </ul>

      <h2>Obrađeni</h2>
      <ul>
        {obradjeni.map((z) => (
          <li key={z.id}>
            {z.ime}: {NAZIV_STATUSA[z.status]}{z.razlog_odbijanja && ` (razlog: ${z.razlog_odbijanja})`}
          </li>
        ))}
      </ul>

      {odbijanje && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,.4)", display: "grid", placeItems: "center" }}>
          <div style={{ background: "white", padding: 20, borderRadius: 8, width: 360 }}>
            <h3>Odbijanje zahteva: {odbijanje.ime}</h3>
            <label>Razlog odbijanja (obavezno)<br />
              <textarea rows={4} style={{ width: "100%" }} value={razlog} onChange={(e) => setRazlog(e.target.value)} />
            </label>
            {greskaRazloga && <div style={{ color: "crimson" }}>{greskaRazloga}</div>}
            <button onClick={potvrdiOdbijanje}>Odbij zahtev</button>{" "}
            <button onClick={() => setOdbijanje(null)}>Otkaži</button>
          </div>
        </div>
      )}
    </div>
  );
}

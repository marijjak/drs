import { useEffect, useState } from "react";
import { obrisiKorisnika, sviKorisnici } from "../api/admin";

export default function AdminKorisnici() {
  const [korisnici, setKorisnici] = useState([]);
  const [poruka, setPoruka] = useState("");
  const [greska, setGreska] = useState("");

  useEffect(() => {
    sviKorisnici().then(setKorisnici).catch(() => setGreska("Korisnike nije moguće učitati."));
  }, []);

  async function obrisi(korisnik) {
    if (!window.confirm(`Da li sigurno želite da obrišete nalog ${korisnik.ime} ${korisnik.prezime}?`)) return;
    setPoruka("");
    setGreska("");
    try {
      await obrisiKorisnika(korisnik.id);
      setKorisnici((stari) => stari.filter((k) => k.id !== korisnik.id));
      setPoruka("Nalog je obrisan.");
    } catch (e) {
      setGreska(e.greska || "Nalog nije obrisan.");
    }
  }

  return (
    <section className="kartica siroka">
      <title>Korisnici | Ribolovne lokacije</title>
      <h1>Korisnici</h1>
      {poruka && <p className="uspeh" role="status">{poruka}</p>}
      {greska && <p className="greska" role="alert">{greska}</p>}
      <table>
        <thead>
          <tr><th>#</th><th>Ime i prezime</th><th>Email</th><th>Uloga</th><th><span className="samo-citac">Akcije</span></th></tr>
        </thead>
        <tbody>
          {korisnici.map((k) => (
            <tr key={k.id}>
              <td>{k.id}</td>
              <td>{k.ime} {k.prezime}</td>
              <td>{k.email}</td>
              <td>{k.uloga}</td>
              <td>{k.uloga !== "admin" && <button type="button" onClick={() => obrisi(k)}>Obriši</button>}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

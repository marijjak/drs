import { useEffect, useState } from "react";
import { obrisiKorisnika, sviKorisnici } from "../api/admin";
import Avatar from "../components/Avatar";
import OznakaUloge from "../components/OznakaUloge";
import { uprosti } from "../utils/pretraga";

const ULOGE = [["", "Svi"], ["ribolovac", "Ribolovci"], ["autor", "Autori"], ["admin", "Administratori"]];

const saUlogom = (korisnici, uloga) => korisnici.filter((k) => !uloga || k.uloga === uloga);

const odgovara = (k, upit) => uprosti(`${k.ime} ${k.prezime} ${k.email}`).includes(uprosti(upit));

export default function AdminKorisnici() {
  const [korisnici, setKorisnici] = useState([]);
  const [upit, setUpit] = useState("");
  const [uloga, setUloga] = useState("");
  const [poruka, setPoruka] = useState("");
  const [greska, setGreska] = useState("");
  const prikazani = saUlogom(korisnici, uloga).filter((k) => odgovara(k, upit));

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
    <div className="admin">
      <title>Korisnici | Ribolovne lokacije</title>
      <h1>Korisnici</h1>
      {poruka && <p className="uspeh" role="status">{poruka}</p>}
      {greska && <p className="greska" role="alert">{greska}</p>}
      <div className="korisnici-filteri">
        <input type="search" aria-label="Ime ili email" placeholder="Ime ili email" value={upit}
          onChange={(e) => setUpit(e.target.value)} />
        <div className="izbor" role="group" aria-label="Uloga">
          {ULOGE.map(([kljuc, naziv]) => (
            <button key={kljuc} type="button" aria-pressed={uloga === kljuc} onClick={() => setUloga(kljuc)}>
              {naziv} ({saUlogom(korisnici, kljuc).length})
            </button>
          ))}
        </div>
      </div>
      <table className="korisnici">
        <thead>
          <tr><th>Korisnik</th><th>Uloga</th><th>Država</th><th><span className="samo-citac">Akcije</span></th></tr>
        </thead>
        <tbody>
          {prikazani.map((k) => (
            <tr key={k.id}>
              <td>
                <div className="korisnik">
                  <Avatar osoba={k} />
                  <div><strong>{k.ime} {k.prezime}</strong><span>{k.email}</span></div>
                </div>
              </td>
              <td><OznakaUloge uloga={k.uloga} /></td>
              <td>{k.drzava}</td>
              <td>{k.uloga !== "admin" && <button type="button" onClick={() => obrisi(k)}>Obriši</button>}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {korisnici.length > 0 && prikazani.length === 0 && <p className="pomoc">Nijedan korisnik ne odgovara pretrazi.</p>}
    </div>
  );
}

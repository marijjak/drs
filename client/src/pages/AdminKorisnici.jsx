import { useEffect, useState } from "react";
import { obrisiKorisnika, sviKorisnici } from "../api/marija";

export default function AdminKorisnici() {
  const [korisnici, setKorisnici] = useState([]);
  const [poruka, setPoruka] = useState("");

  useEffect(() => {
    sviKorisnici().then(setKorisnici).catch(() => setPoruka("Korisnike nije moguće učitati."));
  }, []);

  async function obrisi(korisnik) {
    if (!window.confirm(`Da li sigurno želite da obrišete nalog ${korisnik.ime} ${korisnik.prezime}?`)) return;
    try {
      await obrisiKorisnika(korisnik.id);
      setKorisnici(korisnici.filter((k) => k.id !== korisnik.id));
      setPoruka("Nalog je obrisan.");
    } catch (err) {
      setPoruka(err.greska || "Nalog nije obrisan.");
    }
  }

  return (
    <div>
      <h1>Korisnici</h1>
      {poruka && <p><b>{poruka}</b></p>}
      <table border="1" cellPadding="6" style={{ borderCollapse: "collapse" }}>
        <thead>
          <tr><th>#</th><th>Ime i prezime</th><th>Email</th><th>Uloga</th><th></th></tr>
        </thead>
        <tbody>
          {korisnici.map((k) => (
            <tr key={k.id}>
              <td>{k.id}</td>
              <td>{k.ime} {k.prezime}</td>
              <td>{k.email}</td>
              <td>{k.uloga}</td>
              <td>{k.uloga !== "admin" && <button onClick={() => obrisi(k)}>Obriši</button>}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

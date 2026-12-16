import { useEffect, useState } from "react";
import { izmeniProfil, mojProfil, postaviSliku, urlSlike, zatraziUloguAutora } from "../api/marija";

const POLJA = [
  ["ime", "Ime", "text"],
  ["prezime", "Prezime", "text"],
  ["email", "Email", "email"],
  ["datum_rodjenja", "Datum rođenja", "date"],
  ["drzava", "Država", "text"],
  ["ulica", "Ulica", "text"],
  ["broj", "Broj", "text"],
];

// Samo polja koja smeju da se menjaju. Server odbija ostala (id, uloga, slika) sa 400.
function poljaZaIzmenu(profil) {
  const forma = { pol: profil.pol };
  for (const [kljuc] of POLJA) forma[kljuc] = profil[kljuc];
  return forma;
}

// Ista pravila kao na serveru (schemas/profil.py), da korisnik odmah vidi grešku.
function proveri(f) {
  const greske = {};
  for (const [kljuc, naziv] of POLJA) {
    if (!String(f[kljuc] || "").trim()) greske[kljuc] = `${naziv} je obavezno polje.`;
  }
  if (f.email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(f.email)) greske.email = "Neispravan email.";
  if (f.datum_rodjenja && new Date(f.datum_rodjenja) >= new Date()) {
    greske.datum_rodjenja = "Datum rođenja mora biti u prošlosti.";
  }
  if (!["muski", "zenski"].includes(f.pol)) greske.pol = "Izaberite pol.";
  return greske;
}

export default function MojProfil() {
  const [profil, setProfil] = useState(null);
  const [forma, setForma] = useState(null);
  const [izmena, setIzmena] = useState(false);
  const [greske, setGreske] = useState({});
  const [poruka, setPoruka] = useState("");

  useEffect(() => {
    mojProfil().then(setProfil).catch(() => setPoruka("Profil nije moguće učitati."));
  }, []);

  if (!profil) return <p>{poruka || "Učitavanje…"}</p>;

  async function sacuvaj(e) {
    e.preventDefault();
    const lokalne = proveri(forma);
    setGreske(lokalne);
    if (Object.keys(lokalne).length) return;
    try {
      setProfil(await izmeniProfil(forma));
      setIzmena(false);
      setPoruka("Profil je sačuvan.");
    } catch (err) {
      // Server vraća {greske: {polje: ["poruka"]}}
      const sa_servera = {};
      for (const [k, v] of Object.entries(err.greske || {})) sa_servera[k] = [].concat(v).join(" ");
      setGreske(sa_servera);
      setPoruka(err.greska || "Profil nije sačuvan.");
    }
  }

  async function promeniSliku(e) {
    const fajl = e.target.files[0];
    if (!fajl) return;
    if (!["image/jpeg", "image/png"].includes(fajl.type)) return setPoruka("Dozvoljene su samo .jpg i .png slike.");
    if (fajl.size > 2 * 1024 * 1024) return setPoruka("Slika može imati najviše 2 MB.");
    try {
      const { slika } = await postaviSliku(fajl);
      setProfil({ ...profil, slika });
      setPoruka("Slika je promenjena.");
    } catch (err) {
      setPoruka(err.greska || "Slika nije sačuvana.");
    }
  }

  async function zatrazi() {
    try {
      await zatraziUloguAutora();
      setPoruka("Zahtev je poslat administratoru.");
    } catch (err) {
      setPoruka(err.greska || "Zahtev nije poslat.");
    }
  }

  return (
    <div style={{ maxWidth: 520, margin: "0 auto" }}>
      <h1>Moj profil</h1>
      {poruka && <p><b>{poruka}</b></p>}

      <div style={{ display: "flex", gap: 16, alignItems: "center" }}>
        {profil.slika
          ? <img src={urlSlike(profil.slika)} alt="Profilna slika" width={96} height={96} style={{ borderRadius: "50%", objectFit: "cover" }} />
          : <div style={{ width: 96, height: 96, borderRadius: "50%", background: "#ddd" }} />}
        <label>
          Promeni sliku (jpg/png, do 2 MB)
          <br />
          <input type="file" accept="image/jpeg,image/png" onChange={promeniSliku} />
        </label>
      </div>

      {!izmena ? (
        <>
          <table>
            <tbody>
              {POLJA.map(([kljuc, naziv]) => (
                <tr key={kljuc}><th style={{ textAlign: "left" }}>{naziv}</th><td>{profil[kljuc]}</td></tr>
              ))}
              <tr><th style={{ textAlign: "left" }}>Pol</th><td>{profil.pol === "zenski" ? "ženski" : "muški"}</td></tr>
              <tr><th style={{ textAlign: "left" }}>Uloga</th><td>{profil.uloga}</td></tr>
            </tbody>
          </table>
          <button onClick={() => { setForma(poljaZaIzmenu(profil)); setGreske({}); setIzmena(true); }}>Izmeni podatke</button>{" "}
          {profil.uloga === "ribolovac" && <button onClick={zatrazi}>Zatraži ulogu autora</button>}
        </>
      ) : (
        <form onSubmit={sacuvaj} noValidate>
          {POLJA.map(([kljuc, naziv, tip]) => (
            <div key={kljuc}>
              <label>{naziv}<br />
                <input type={tip} value={forma[kljuc] || ""} onChange={(e) => setForma({ ...forma, [kljuc]: e.target.value })} />
              </label>
              {greske[kljuc] && <div style={{ color: "crimson" }}>{greske[kljuc]}</div>}
            </div>
          ))}
          <div>
            <label>Pol<br />
              <select value={forma.pol || ""} onChange={(e) => setForma({ ...forma, pol: e.target.value })}>
                <option value="">izaberi</option>
                <option value="muski">muški</option>
                <option value="zenski">ženski</option>
              </select>
            </label>
            {greske.pol && <div style={{ color: "crimson" }}>{greske.pol}</div>}
          </div>
          <button type="submit">Sačuvaj</button>{" "}
          <button type="button" onClick={() => setIzmena(false)}>Otkaži</button>
        </form>
      )}
    </div>
  );
}

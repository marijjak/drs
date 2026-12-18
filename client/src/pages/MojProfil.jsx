import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import Polje from "../components/Polje";
import { useAuth } from "../context/AuthContext";
import { izmeniProfil, mojProfil, postaviSliku, urlSlike, zatraziUloguAutora } from "../api/marija";
import vode from "../podaci/vode.json";

const ULOGE = { ribolovac: "Ribolovac", autor: "Autor", admin: "Administrator" };
const POL = { muski: "Muški", zenski: "Ženski" };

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

function datum(iso) {
  if (!iso) return "";
  return new Date(`${iso}T00:00:00`).toLocaleDateString("sr-Latn-RS", { day: "numeric", month: "long", year: "numeric" });
}

function Podatak({ naziv, children }) {
  return <div><dt>{naziv}</dt><dd>{children}</dd></div>;
}

function Vodotoci() {
  return (
    <svg className="profil-vode" viewBox="0 -10 320 150" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      {vode.reke.map((r) => <path key={r.naziv} className={r.vrsta} d={r.d} strokeWidth={r.debljina} />)}
      {vode.jezera.map((j) => <path key={j.naziv} className="jezero" d={j.d} />)}
    </svg>
  );
}

function Ikona({ oblik }) {
  return (
    <svg className="ikona" viewBox="0 0 24 24" aria-hidden="true">
      {oblik === "osoba" && <><circle cx="12" cy="8" r="4" /><path d="M4 21c1.5-4.5 4.5-6.5 8-6.5s6.5 2 8 6.5" /></>}
      {oblik === "kontakt" && <><rect x="3" y="5" width="18" height="14" rx="2" /><path d="m4 7 8 6 8-6" /></>}
      {oblik === "autor" && <><path d="M12 21s-6.5-6-6.5-11A6.5 6.5 0 0 1 18.5 10c0 5-6.5 11-6.5 11Z" /><circle cx="12" cy="10" r="2.4" /></>}
    </svg>
  );
}

function Uloga({ profil, zahtev, zatrazi }) {
  if (profil.uloga === "ribolovac") {
    return (
      <section className="profil-uloga">
        <Ikona oblik="autor" />
        <div>
          <h2>Postani autor</h2>
          <p>Znaš mesto gde riba radi? Kao autor objavljuješ lokacije, a svaka dobija svoje polje na karti.</p>
          <p role="status" className={zahtev?.tip}>{zahtev?.tekst}</p>
        </div>
        {zahtev?.tip !== "uspeh" && <button type="button" onClick={zatrazi}>Zatraži ulogu autora</button>}
      </section>
    );
  }
  if (profil.uloga === "autor") {
    return (
      <section className="profil-uloga">
        <Ikona oblik="autor" />
        <div>
          <h2>Tvoje lokacije</h2>
          <p>Kao autor dodaješ i menjaš mesta koja se vide na karti.</p>
        </div>
        <Link className="dugme" to="/moje-lokacije">Moje lokacije</Link>
      </section>
    );
  }
  if (profil.uloga === "admin") {
    return (
      <section className="profil-uloga">
        <Ikona oblik="autor" />
        <div>
          <h2>Administracija</h2>
          <p>Pregled korisnika i odluke o zahtevima za ulogu autora.</p>
        </div>
        <div className="akcije-red">
          <Link className="dugme sekundarno" to="/admin/korisnici">Korisnici</Link>
          <Link className="dugme" to="/admin/zahtevi">Zahtevi</Link>
        </div>
      </section>
    );
  }
  return null;
}

function Avatar({ profil }) {
  if (profil.slika) return <img className="profil-avatar" src={urlSlike(profil.slika)} alt="" />;
  return <span className="profil-avatar prazan" aria-hidden="true">{profil.ime?.[0]}{profil.prezime?.[0]}</span>;
}

export default function MojProfil() {
  const { osveziKorisnika } = useAuth();
  const [profil, setProfil] = useState(null);
  const [forma, setForma] = useState(null);
  const [izmena, setIzmena] = useState(false);
  const [greske, setGreske] = useState({});
  const [poruka, setPoruka] = useState("");
  const [greskaCuvanja, setGreskaCuvanja] = useState("");
  const [cuva, setCuva] = useState(false);
  const [fotografija, setFotografija] = useState(null);
  const [zahtev, setZahtev] = useState(null);
  const izborFajla = useRef(null);

  useEffect(() => {
    mojProfil().then(setProfil).catch(() => setPoruka("Profil nije moguće učitati."));
  }, []);

  if (!profil) return <p className="stanje">{poruka || "Učitavanje…"}</p>;

  const polje = (kljuc, naziv, tip = "text") => (
    <Polje naziv={naziv} type={tip} value={forma[kljuc] || ""} greska={greske[kljuc]}
      onChange={(e) => setForma({ ...forma, [kljuc]: e.target.value })} />
  );

  function zapocniIzmenu() {
    setForma(poljaZaIzmenu(profil));
    setGreske({});
    setGreskaCuvanja("");
    setPoruka("");
    setIzmena(true);
  }

  function otkazi() {
    setIzmena(false);
    setGreske({});
    setGreskaCuvanja("");
    setFotografija(null);
  }

  async function sacuvaj(e) {
    e.preventDefault();
    const lokalne = proveri(forma);
    setGreske(lokalne);
    setGreskaCuvanja("");
    if (Object.keys(lokalne).length) return;
    setCuva(true);
    try {
      setProfil(await izmeniProfil(forma));
      setIzmena(false);
      setFotografija(null);
      setPoruka("Podaci su sačuvani.");
      osveziKorisnika?.();
    } catch (err) {
      const sa_servera = {};
      for (const [k, v] of Object.entries(err.greske || {})) sa_servera[k] = [].concat(v).join(" ");
      setGreske(sa_servera);
      setGreskaCuvanja(err.greska || "Podaci nisu sačuvani. Proverite označena polja.");
    } finally {
      setCuva(false);
    }
  }

  async function promeniSliku(e) {
    const fajl = e.target.files[0];
    if (!fajl) return;
    try {
      if (!["image/jpeg", "image/png"].includes(fajl.type)) {
        setFotografija({ tip: "greska", tekst: "Dozvoljene su samo .jpg i .png slike." });
        return;
      }
      if (fajl.size > 2 * 1024 * 1024) {
        setFotografija({ tip: "greska", tekst: "Slika može imati najviše 2 MB." });
        return;
      }
      setFotografija({ tip: "pomoc", tekst: "Šaljem fotografiju…" });
      const { slika } = await postaviSliku(fajl);
      setProfil((stari) => ({ ...stari, slika }));
      setFotografija({ tip: "uspeh", tekst: "Fotografija je promenjena." });
    } catch (err) {
      setFotografija({ tip: "greska", tekst: err.greska || "Fotografija nije sačuvana." });
    } finally {
      e.target.value = "";
    }
  }

  async function zatrazi() {
    try {
      await zatraziUloguAutora();
      setZahtev({ tip: "uspeh", tekst: "Zahtev je poslat i čeka odluku administratora." });
    } catch (err) {
      setZahtev({ tip: "greska", tekst: err.greska || "Zahtev nije poslat." });
    }
  }

  const imePrezime = `${profil.ime} ${profil.prezime}`;

  const zaglavlje = (
    <header className="profil-vrh">
      <Vodotoci />
      <Avatar profil={profil} />
      {izmena ? (
        <div className="profil-ime">
          <h1 className="samo-citac">Izmena profila</h1>
          <div className="mreza">
            {polje("ime", "Ime")}
            {polje("prezime", "Prezime")}
          </div>
        </div>
      ) : (
        <div className="profil-ime">
          <h1>{imePrezime}</h1>
          <p className={`profil-oznaka ${profil.uloga}`}>{ULOGE[profil.uloga] || profil.uloga}</p>
        </div>
      )}
      <div className="profil-akcije">
        {izmena ? (
          <>
            <button type="submit" disabled={cuva}>{cuva ? "Čuvam…" : "Sačuvaj podatke"}</button>
            <button type="button" className="sekundarno" onClick={otkazi}>Otkaži</button>
          </>
        ) : (
          <button type="button" onClick={zapocniIzmenu}>Izmeni podatke</button>
        )}
      </div>
      {izmena && (
        <div className="profil-fotografija">
          <button type="button" className="sekundarno" onClick={() => izborFajla.current.click()}>Promeni fotografiju</button>
          <input ref={izborFajla} type="file" accept="image/jpeg,image/png" hidden onChange={promeniSliku}
            aria-label="Izaberi fotografiju" />
          <p className="pomoc">Fotografija se šalje čim je izabereš (.jpg ili .png, do 2 MB). „Sačuvaj podatke” čuva ostala polja.</p>
          <p role="status" className={fotografija?.tip}>{fotografija?.tekst}</p>
        </div>
      )}
    </header>
  );

  if (izmena) {
    return (
      <form className="profil" onSubmit={sacuvaj} noValidate>
        {zaglavlje}
        {greskaCuvanja && <p className="greska" role="alert">{greskaCuvanja}</p>}
        <div className="profil-grupe">
          <section>
            <h2><Ikona oblik="osoba" />Lični podaci</h2>
            {polje("datum_rodjenja", "Datum rođenja", "date")}
            <Polje naziv="Pol" value={forma.pol || ""} greska={greske.pol}
              onChange={(e) => setForma({ ...forma, pol: e.target.value })}>
              <option value="">Izaberite</option>
              <option value="muski">Muški</option>
              <option value="zenski">Ženski</option>
            </Polje>
          </section>
          <section>
            <h2><Ikona oblik="kontakt" />Kontakt i adresa</h2>
            {polje("email", "Email", "email")}
            {polje("drzava", "Država")}
            <div className="profil-adresa">
              {polje("ulica", "Ulica")}
              {polje("broj", "Broj")}
            </div>
          </section>
        </div>
      </form>
    );
  }

  return (
    <div className="profil">
      {zaglavlje}
      {poruka && <p className="uspeh" role="status">{poruka}</p>}
      <div className="profil-grupe">
        <section>
          <h2><Ikona oblik="osoba" />Lični podaci</h2>
          <dl>
            <Podatak naziv="Datum rođenja">{datum(profil.datum_rodjenja)}</Podatak>
            <Podatak naziv="Pol">{POL[profil.pol] || profil.pol}</Podatak>
          </dl>
        </section>
        <section>
          <h2><Ikona oblik="kontakt" />Kontakt i adresa</h2>
          <dl>
            <Podatak naziv="Email">{profil.email}</Podatak>
            <Podatak naziv="Država">{profil.drzava}</Podatak>
            <Podatak naziv="Ulica i broj">{profil.ulica} {profil.broj}</Podatak>
          </dl>
        </section>
      </div>
      <Uloga profil={profil} zahtev={zahtev} zatrazi={zatrazi} />
    </div>
  );
}

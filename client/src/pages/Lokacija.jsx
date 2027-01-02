import { useEffect, useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import { jednaLokacija, urlSlikeLokacije } from "../api/lokacije";
import Komentari from "../components/Komentari";
import OcenaIOmiljena from "../components/OcenaIOmiljena";
import Prognoza from "../components/Prognoza";
import Sifra from "../components/Sifra";
import UloviLokacije from "../components/UloviLokacije";
import { useAuth } from "../context/AuthContext";
import jezero from "../slike/jezero.jpg";
import { najblizeMesto, opisVode, polje } from "../utils/karta";
import { koraci, velikoSlovo } from "../utils/pretraga";

const broj = (n, d = 4) => n.toLocaleString("sr-Latn-RS", { maximumFractionDigits: d });

const stepeni = (n, pozitivno, negativno) => `${broj(Math.abs(n))}° ${n < 0 ? negativno : pozitivno}`;

function adresaKarte(lat, lon) {
  const okvir = [lon - 0.035, lat - 0.018, lon + 0.035, lat + 0.018].map((b) => b.toFixed(5)).join(",");
  return `https://www.openstreetmap.org/export/embed.html?bbox=${encodeURIComponent(okvir)}&layer=mapnik&marker=${lat}%2C${lon}`;
}

function Podatak({ naziv, children }) {
  return <div><dt>{naziv}</dt><dd>{children}</dd></div>;
}

export default function Lokacija() {
  const { id } = useParams();
  const { state } = useLocation();
  const { korisnik } = useAuth();
  const [l, postavi] = useState(null);
  const [greska, postaviGresku] = useState(null);
  const povratak = state?.povratak || "/";
  const promeni = (idLokacije, novo) => postavi((stara) => (stara?.id === idLokacije ? { ...stara, ...novo } : stara));

  useEffect(() => {
    let aktivno = true;
    window.scrollTo?.(0, 0);
    postavi(null);
    postaviGresku(null);
    jednaLokacija(id).then((p) => aktivno && postavi(p)).catch((e) => aktivno && postaviGresku(e));
    return () => {
      aktivno = false;
    };
  }, [id]);

  if (greska) {
    return (
      <section className="stanje">
        <h1>{greska.status === 404 ? "Ova lokacija više ne postoji" : "Lokacija nije učitana"}</h1>
        {greska.status !== 404 && <p role="alert">{greska.greska || "Osvežite stranicu."}</p>}
        <Link className="dugme" to={povratak}>Nazad na listu</Link>
      </section>
    );
  }
  if (!l) return <p className="stanje">Učitavanje…</p>;

  const mesto = najblizeMesto(l.latitude, l.longitude);
  const dodatno = [
    l.nocni_ribolov && "može i noću",
    l.za_decu && "pogodno za decu",
    l.besplatno && "ribolov je besplatan",
  ].filter(Boolean);

  return (
    <article className="lokacija">
      <title>{`${l.naziv} | Ribolovne lokacije`}</title>
      <header className="lokacija-glava">
        <img src={l.slika ? urlSlikeLokacije(l.slika) : jezero} alt={l.slika ? l.naziv : ""} />
        <div className="lokacija-vrh">
          <Link to={povratak}>Nazad na listu</Link>
          {korisnik?.uloga === "autor" && korisnik.id === l.autor_id && <Link to="/moje-lokacije">Izmeni u mojim lokacijama</Link>}
        </div>
        <div className="lokacija-naslov">
          <div>
            <h1>{l.naziv}</h1>
            <p><Sifra polje={polje(l.latitude, l.longitude)} /> {opisVode(l)}</p>
          </div>
          <OcenaIOmiljena key={l.id} lokacija={l} naPromenu={promeni} />
        </div>
      </header>

      <dl className="lokacija-podaci">
        <Podatak naziv="Riba">{velikoSlovo(l.ciljne_ribe.join(", "))}</Podatak>
        <Podatak naziv="Najbolje vreme">{velikoSlovo(l.sezona)}, {l.doba_dana}</Podatak>
        <Podatak naziv="Dozvola">{l.potrebna_dozvola ? "Potrebna" : "Nije označena"}</Podatak>
        <Podatak naziv="Trajanje izleta">{velikoSlovo(l.trajanje_izleta)}</Podatak>
        <Podatak naziv="Težina">{velikoSlovo(l.tezina)}</Podatak>
        <Podatak naziv="Broj ribolovaca">{l.broj_ribolovaca}</Podatak>
        {dodatno.length > 0 && <Podatak naziv="Dobro je znati">{velikoSlovo(dodatno.join(", "))}</Podatak>}
      </dl>

      <Prognoza idLokacije={l.id} />

      <div className="lokacija-sadrzaj">
        <div>
          <section className="tehnika">
            <h2>Kako se ovde peca</h2>
            <ol>
              {koraci(l.tehnika).map((korak, i) => <li key={i}>{korak}</li>)}
            </ol>
            <p>Zapisao autor <Link to={"/autori/" + l.autor_id}>{l.autor}</Link>, {new Date(l.datum_kreiranja).toLocaleDateString("sr-Latn-RS", { day: "numeric", month: "long", year: "numeric" })}</p>
          </section>
          <section>
            <h2>Oprema i mamci</h2>
            <p className="oprema">{l.oprema_mamci}</p>
          </section>
        </div>
        <section className="kako-stici">
          <h2>Kako stići</h2>
          <iframe title={`Karta okoline: ${l.naziv}`} src={adresaKarte(l.latitude, l.longitude)} loading="lazy" />
          <p>
            {mesto && <>{mesto.naziv}{mesto.km >= 1.5 && `, ${Math.round(mesto.km)} km vazdušnom linijom`}<br /></>}
            {stepeni(l.latitude, "severno", "južno")}, {stepeni(l.longitude, "istočno", "zapadno")}
          </p>
          <a className="dugme" target="_blank" rel="noreferrer"
            href={`https://www.google.com/maps/dir/?api=1&destination=${l.latitude},${l.longitude}`}>
            Otvori putanju u Google mapama
          </a>
        </section>
      </div>

      <UloviLokacije key={`ulovi-${l.id}`} lokacija={l} naPromenu={promeni} />
      <Komentari key={l.id} id={l.id} korisnik={korisnik} />
    </article>
  );
}

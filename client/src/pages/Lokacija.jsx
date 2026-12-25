import { useEffect, useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import { jednaLokacija, urlSlikeLokacije } from "../api/lokacije";
import OcenaIOmiljena from "../components/OcenaIOmiljena";
import Sifra from "../components/Sifra";
import UloviLokacije from "../components/UloviLokacije";
import { useAuth } from "../context/AuthContext";
import { najblizeMesto, opisVode, polje } from "../utils/karta";
import { koraci, velikoSlovo } from "../utils/pretraga";

const broj = (n, d = 4) => n.toLocaleString("sr-Latn-RS", { maximumFractionDigits: d });

const stepeni = (n, pozitivno, negativno) => `${broj(Math.abs(n))}° ${n < 0 ? negativno : pozitivno}`;

function adresaKarte(lat, lon) {
  const okvir = [lon - 0.035, lat - 0.018, lon + 0.035, lat + 0.018].map((b) => b.toFixed(5)).join(",");
  return `https://www.openstreetmap.org/export/embed.html?bbox=${encodeURIComponent(okvir)}&layer=mapnik&marker=${lat}%2C${lon}`;
}

function Podatak({ naziv, children, siroko }) {
  return <div className={siroko ? "siroko" : undefined}><dt>{naziv}</dt><dd>{children}</dd></div>;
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
  const beleske = koraci(l.tehnika);
  const dodatno = [
    l.nocni_ribolov && "može i noću",
    l.za_decu && "pogodno za decu",
    l.besplatno && "ribolov je besplatan",
  ].filter(Boolean);

  return (
    <article className="lokacija">
      <title>{`${l.naziv} | Ribolovne lokacije`}</title>
      <div className="lokacija-glava">
        <div className="lokacija-podaci">
          <div className="lokacija-vrh">
            <Link to={povratak}>Nazad na listu</Link>
            {korisnik?.uloga === "autor" && korisnik.id === l.autor_id && <Link to="/moje-lokacije">Izmeni u mojim lokacijama</Link>}
          </div>
          <header>
            <p className="lokacija-polozaj"><Sifra polje={polje(l.latitude, l.longitude)} /> {opisVode(l)}</p>
            <h1>{l.naziv}</h1>
            <ul className="za-odluku">
              <li>{velikoSlovo(l.ciljne_ribe.join(", "))}</li>
              <li>{velikoSlovo(l.sezona)} · {l.doba_dana}</li>
              <li>{l.potrebna_dozvola ? "Potrebna dozvola" : "Dozvola nije označena"}</li>
            </ul>
          </header>

          <OcenaIOmiljena key={l.id} lokacija={l} naPromenu={promeni} />

          <section className="za-izlazak">
            <h2>Za izlazak</h2>
            {beleske[0] && (
              <p className="savet"><span>Savet sa terena</span>{beleske[0]}</p>
            )}
            <dl>
              {mesto && (
                <Podatak naziv="Najbliže mesto">
                  {mesto.naziv}{mesto.km >= 1.5 && `, ${Math.round(mesto.km)} km vazdušnom linijom`}
                </Podatak>
              )}
              <Podatak naziv="Koordinate" siroko>
                {stepeni(l.latitude, "severno", "južno")}, {stepeni(l.longitude, "istočno", "zapadno")}
              </Podatak>
              <Podatak naziv="Trajanje izleta">{velikoSlovo(l.trajanje_izleta)}</Podatak>
              <Podatak naziv="Težina">{velikoSlovo(l.tezina)}</Podatak>
              <Podatak naziv="Preporučeni broj ribolovaca">{l.broj_ribolovaca}</Podatak>
              {dodatno.length > 0 && <Podatak naziv="Dobro je znati">{velikoSlovo(dodatno.join(", "))}</Podatak>}
            </dl>
            <a className="dugme" target="_blank" rel="noreferrer"
              href={`https://www.google.com/maps/dir/?api=1&destination=${l.latitude},${l.longitude}`}>
              Otvori putanju u Google mapama
            </a>
          </section>
        </div>
        <iframe className="lokacija-karta" title={`Karta okoline: ${l.naziv}`} src={adresaKarte(l.latitude, l.longitude)} loading="lazy" />
      </div>

      {l.slika && <img className="lokacija-slika" src={urlSlikeLokacije(l.slika)} alt={l.naziv} />}

      <div className="lokacija-beleske">
        <section className="beleska">
          <h2>Tehnika</h2>
          <ol>
            {beleske.map((korak, i) => <li key={i}>{korak}</li>)}
          </ol>
          <p>Zapisao autor {l.autor}, {new Date(l.datum_kreiranja).toLocaleDateString("sr-Latn-RS", { day: "numeric", month: "long", year: "numeric" })}</p>
        </section>
        <section>
          <h2>Oprema i mamci</h2>
          <p className="oprema">{l.oprema_mamci}</p>
        </section>
      </div>

      <UloviLokacije key={`ulovi-${l.id}`} lokacija={l} naPromenu={promeni} />
    </article>
  );
}

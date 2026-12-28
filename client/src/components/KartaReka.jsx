import { Link } from "react-router-dom";
import { urlSlikeLokacije } from "../api/lokacije";
import { MESTA } from "../podaci/mesta";
import vode from "../podaci/vode.json";
import { KOLONE, REDOVI, SIRINA, VISINA, oblikVode, opisVode, polje, tacka } from "../utils/karta";
import { velikoSlovo } from "../utils/pretraga";
import Sifra from "./Sifra";
import { CrtezVoda, IsecakKarte } from "./Vode";

const procenat = (deo, celina) => `${(deo / celina) * 100}%`;
const SIRINA_POLJA = SIRINA / KOLONE.length;
const VISINA_POLJA = VISINA / REDOVI.length;

const KRUG = "M24 54C20 46 7 36 7 22a17 17 0 0 1 34 0c0 14-13 24-17 32z";
const GLAVE = {
  reka: KRUG,
  jezero: "M24 54l-6-14h-7a5 5 0 0 1-5-5V10a5 5 0 0 1 5-5h26a5 5 0 0 1 5 5v25a5 5 0 0 1-5 5h-7z",
  kanal: "M24 54L4 25a5 5 0 0 1 .5-6L20.5 3.5a5 5 0 0 1 7 0L43.5 19a5 5 0 0 1 .5 6z",
  ostalo: KRUG,
};
const LEGENDA = [["reka", "Reka"], ["jezero", "Stajaća voda"], ["kanal", "Kanal"], ["ostalo", "Ostale vode"]];

function Mreza({ aktivnoPolje }) {
  return (
    <g className="karta-mreza">
      {aktivnoPolje && (
        <rect x={KOLONE.indexOf(aktivnoPolje[0]) * SIRINA_POLJA} y={REDOVI.indexOf(Number(aktivnoPolje[1])) * VISINA_POLJA}
          width={SIRINA_POLJA} height={VISINA_POLJA} />
      )}
      {[...KOLONE, ""].map((k, i) => <line key={k} x1={i * SIRINA_POLJA} x2={i * SIRINA_POLJA} y1="-60" y2={VISINA + 60} />)}
      {[...REDOVI, ""].map((r, i) => <line key={r} x1="-400" x2={SIRINA + 200} y1={i * VISINA_POLJA} y2={i * VISINA_POLJA} />)}
    </g>
  );
}

function OznakePolja({ naziv, oznake, aktivna }) {
  return (
    <div className={naziv} aria-hidden="true">
      {oznake.map((o) => <span key={o} className={String(o) === aktivna ? "aktivno" : undefined}>{o}</span>)}
    </div>
  );
}

function Podloga({ aktivnoPolje }) {
  return (
    <svg viewBox={`0 0 ${SIRINA} ${VISINA}`} aria-hidden="true">
      <use href="#vode" />
      <Mreza aktivnoPolje={aktivnoPolje} />
      {vode.jezera.map((j) => <text key={j.naziv} className="karta-jezero-ime" x={j.x} y={j.y}>{j.natpis}</text>)}
      {vode.natpisi.map((n, i) => (
        <g key={n.d}>
          <path id={`tok-${i}`} d={n.d} fill="none" />
          <text className={`karta-voda ${n.vrsta}`}>
            <textPath href={`#tok-${i}`} startOffset="50%">{n.naziv}</textPath>
          </text>
        </g>
      ))}
      {MESTA.filter((m) => m.naKarti).map((m) => {
        const { x, y } = tacka(m.lat, m.lon);
        return (
          <g key={m.naziv} className="karta-mesto">
            <circle cx={x} cy={y} r="1.2" />
            <text x={x + (m.levo ? -3.5 : 3.5)} y={y + 2 + m.dy} textAnchor={m.levo ? "end" : "start"}>{m.naziv}</text>
          </g>
        );
      })}
    </svg>
  );
}

function Igla({ oblik }) {
  return (
    <svg className={`igla ${oblik}`} viewBox="0 0 48 56" aria-hidden="true">
      <path className="igla-glava" d={GLAVE[oblik]} />
      <path className="riba" d="M13 22c2.7-4 5.9-5.7 9.3-5.7 2.5 0 4.4 1.3 5.8 3.2L33 16.8v10.4l-4.9-2.7c-1.4 1.9-3.3 3.2-5.8 3.2-3.4 0-6.6-1.7-9.3-5.7z" />
    </svg>
  );
}

function Legenda({ lokacije }) {
  const oblici = new Set(lokacije.map((l) => oblikVode(l.tip_vode)));
  return (
    <ul className="karta-legenda" aria-label="Oznake prema tipu vode">
      {LEGENDA.filter(([oblik]) => oblici.has(oblik)).map(([oblik, naziv]) => (
        <li key={oblik}><Igla oblik={oblik} />{naziv}</li>
      ))}
    </ul>
  );
}

function Oznaka({ lokacija: l, aktivna, naPrelaz, naIzbor }) {
  const { x, y } = tacka(l.latitude, l.longitude);
  return (
    <button
      type="button"
      className={`oznaka${aktivna ? " aktivna" : ""}`}
      style={{ left: procenat(x, SIRINA), top: procenat(y, VISINA) }}
      title={l.naziv}
      aria-label={`${l.naziv}, polje ${polje(l.latitude, l.longitude)}`}
      aria-pressed={aktivna}
      onClick={() => naIzbor(l.id)}
      onMouseEnter={() => naPrelaz(l.id)}
      onMouseLeave={() => naPrelaz(null)}
      onFocus={() => naPrelaz(l.id)}
      onBlur={() => naPrelaz(null)}
    >
      <Igla oblik={oblikVode(l.tip_vode)} />
    </button>
  );
}

function Pregled({ lokacija: l, linkDo }) {
  return (
    <section className="pregled" aria-label={`Izabrano mesto: ${l.naziv}`}>
      {l.slika
        ? <img className="pregled-slika" src={urlSlikeLokacije(l.slika)} alt={l.naziv} />
        : <IsecakKarte lokacija={l} className="pregled-slika" sirina={64} />}
      <div>
        <h2>{l.naziv}</h2>
        <p className="pregled-voda"><Sifra polje={polje(l.latitude, l.longitude)} /> {opisVode(l)}</p>
        <dl>
          <div><dt>Riba</dt><dd>{velikoSlovo(l.ciljne_ribe.join(", "))}</dd></div>
          <div><dt>Najbolje</dt><dd>{velikoSlovo(l.sezona)}, {l.doba_dana}</dd></div>
          <div><dt>Dozvola</dt><dd>{l.potrebna_dozvola ? "Potrebna" : "Nije označena"}</dd></div>
        </dl>
        <Link className="dugme" {...linkDo(l)} aria-label={`Otvori detalje: ${l.naziv}`}>Otvori detalje</Link>
      </div>
    </section>
  );
}

export default function KartaReka({ lokacije, aktivna, izabrana, naPrelaz, naIzbor, linkDo }) {
  const naKarti = lokacije.filter((l) => polje(l.latitude, l.longitude));
  const van = lokacije.length - naKarti.length;
  const aktivnaLokacija = naKarti.find((l) => l.id === aktivna);
  const aktivnoPolje = aktivnaLokacija && polje(aktivnaLokacija.latitude, aktivnaLokacija.longitude);

  return (
    <figure className="karta" aria-label="Karta vodotokova sa lokacijama">
      <CrtezVoda />
      <div className="karta-okvir">
        <Podloga aktivnoPolje={aktivnoPolje} />
        <OznakePolja naziv="karta-kolone" oznake={KOLONE} aktivna={aktivnoPolje?.[0]} />
        <OznakePolja naziv="karta-redovi" oznake={REDOVI} aktivna={aktivnoPolje?.[1]} />
        {naKarti.map((l) => (
          <Oznaka key={l.id} lokacija={l} aktivna={l.id === aktivna} naPrelaz={naPrelaz} naIzbor={naIzbor} />
        ))}
      </div>
      <Legenda lokacije={naKarti} />
      {izabrana && <Pregled lokacija={izabrana} linkDo={linkDo} />}
      <figcaption>
        {van > 0 && `${van} van okvira karte. `}
        Vodotokovi: <a href="https://www.openstreetmap.org/copyright">© OpenStreetMap</a>
      </figcaption>
    </figure>
  );
}

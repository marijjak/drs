import { useEffect, useLayoutEffect, useRef } from "react";
import { Link } from "react-router-dom";
import { MESTA } from "../podaci/mesta";
import vode from "../podaci/vode.json";
import { KOLONE, REDOVI, SIRINA, VISINA, oblikVode, opisVode, polje, tacka } from "../utils/karta";
import { koraci, velikoSlovo } from "../utils/pretraga";
import { urlSlikeLokacije } from "../api/lokacije";

const procenat = (deo, celina) => `${(deo / celina) * 100}%`;
const IVICE_X = [0, ...KOLONE.map((_, i) => ((i + 1) / KOLONE.length) * SIRINA)];
const IVICE_Y = [0, ...REDOVI.map((_, i) => ((i + 1) / REDOVI.length) * VISINA)];
const GLAVNE = vode.reke.filter((r) => r.vrsta === "glavna");

function Podloga({ aktivnoPolje }) {
  return (
    <svg viewBox={`0 0 ${SIRINA} ${VISINA}`} aria-hidden="true">
      {aktivnoPolje && (
        <rect
          className="karta-aktivno-polje"
          x={IVICE_X[KOLONE.indexOf(aktivnoPolje[0])]}
          y={IVICE_Y[REDOVI.indexOf(Number(aktivnoPolje[1]))]}
          width={SIRINA / KOLONE.length}
          height={VISINA / REDOVI.length}
        />
      )}
      <g className="karta-mreza">
        {IVICE_X.map((x) => <line key={`x${x}`} x1={x} x2={x} y1="-60" y2={VISINA + 60} />)}
        {IVICE_Y.map((y) => <line key={`y${y}`} x1="-400" x2={SIRINA + 200} y1={y} y2={y} />)}
      </g>
      {GLAVNE.map((r) => <path key={r.naziv} className="karta-dolina" d={r.d} strokeWidth={r.debljina + 4} />)}
      {vode.reke.map((r) => (
        <path key={r.naziv} className={`karta-tok ${r.vrsta}`} d={r.d} strokeWidth={r.debljina} />
      ))}
      {vode.jezera.map((j) => <path key={j.naziv} className="karta-jezero" d={j.d} />)}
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
            <rect x={x - 1.2} y={y - 1.2} width="2.4" height="2.4" />
            <text x={x + (m.levo ? -3.5 : 3.5)} y={y + 2 + m.dy} textAnchor={m.levo ? "end" : "start"}>{m.naziv}</text>
          </g>
        );
      })}
    </svg>
  );
}

function natpisLevo(lokacija, sve) {
  const { x, y } = tacka(lokacija.latitude, lokacija.longitude);
  const duzina = lokacija.naziv.length * 4.8 + 16;
  if (x + duzina > SIRINA + 30) return true;
  const susedi = sve
    .filter((l) => l.id !== lokacija.id)
    .map((l) => tacka(l.latitude, l.longitude))
    .filter((t) => Math.abs(t.y - y) < 14 && Math.abs(t.x - x) < duzina);
  const desno = susedi.filter((t) => t.x >= x).length;
  return desno > susedi.length - desno;
}

function nacrtajVodilju(figura, linija) {
  const oznaka = figura.querySelector(".oznaka.aktivna");
  const sifra = oznaka && document.querySelector(`#lokacija-${oznaka.dataset.id} .sifra`);
  const f = figura.getBoundingClientRect();
  const natpis = oznaka?.querySelector("a");
  if (natpis) {
    oznaka.classList.remove("obrnuto");
    const n = natpis.getBoundingClientRect();
    if (n.left < f.left || n.right > f.right) oznaka.classList.add("obrnuto");
  }
  const s = sifra?.getBoundingClientRect();
  if (!s || s.left < f.right) {
    linija.setAttribute("d", "");
    return;
  }
  const o = oznaka.getBoundingClientRect();
  const red = s.top + s.height / 2 - f.top;
  const y = Math.min(Math.max(red, 0), f.height);
  const kraj = y === red ? `H${s.left - f.left}` : "";
  linija.setAttribute("d", `M${o.left - f.left} ${o.top - f.top}H${f.width}V${y}${kraj}`);
}

function Pregled({ lokacija: l, linkDo }) {
  const [savet] = koraci(l.tehnika);
  return (
    <section className="pregled" aria-label={`Izabrano mesto: ${l.naziv}`}>
      {l.slika && <img src={urlSlikeLokacije(l.slika)} alt={l.naziv} />}
      <div>
        <h2>{l.naziv}</h2>
        <p className="pregled-voda">{opisVode(l)}</p>
        <dl>
          <div><dt>Riba</dt><dd>{velikoSlovo(l.ciljne_ribe.join(", "))}</dd></div>
          <div><dt>Najbolje vreme</dt><dd>{velikoSlovo(l.sezona)} · {l.doba_dana}</dd></div>
          <div><dt>Dozvola</dt><dd>{l.potrebna_dozvola ? "Potrebna" : "Nije označena"}</dd></div>
        </dl>
        {savet && <p className="pregled-savet">{savet}</p>}
        <Link className="dugme" {...linkDo(l)} aria-label={`Otvori detalje: ${l.naziv}`}>Otvori detalje</Link>
      </div>
    </section>
  );
}

const OBLICI = [["reka", "Reka"], ["jezero", "Stajaća voda"], ["kanal", "Kanal"], ["ostalo", "Ostale vode"]];

export default function KartaReka({ lokacije, aktivna, izabrana, naPrelaz, naIzbor, linkDo }) {
  const figura = useRef(null);
  const linija = useRef(null);
  const naKarti = lokacije.filter((l) => polje(l.latitude, l.longitude));
  const van = lokacije.length - naKarti.length;
  const aktivnaLokacija = naKarti.find((l) => l.id === aktivna);
  const aktivnoPolje = aktivnaLokacija && polje(aktivnaLokacija.latitude, aktivnaLokacija.longitude);

  useLayoutEffect(() => nacrtajVodilju(figura.current, linija.current));

  useEffect(() => {
    const nacrtaj = () => nacrtajVodilju(figura.current, linija.current);
    const posmatrac = window.ResizeObserver && new ResizeObserver(nacrtaj);
    posmatrac?.observe(figura.current.parentElement);
    window.addEventListener("scroll", nacrtaj, { passive: true });
    window.addEventListener("resize", nacrtaj);
    return () => {
      posmatrac?.disconnect();
      window.removeEventListener("scroll", nacrtaj);
      window.removeEventListener("resize", nacrtaj);
    };
  }, []);

  return (
    <figure className="karta" aria-label="Karta vodotokova sa lokacijama" ref={figura}>
      <div className="karta-okvir">
        <Podloga aktivnoPolje={aktivnoPolje} />
        <div className="karta-kolone" aria-hidden="true">
          {KOLONE.map((k) => <span key={k} className={aktivnoPolje?.[0] === k ? "aktivno" : undefined}>{k}</span>)}
        </div>
        <div className="karta-redovi" aria-hidden="true">
          {REDOVI.map((r) => <span key={r} className={aktivnoPolje?.[1] === String(r) ? "aktivno" : undefined}>{r}</span>)}
        </div>
      </div>
      <svg className="vodilja" aria-hidden="true"><path ref={linija} /></svg>
      <div className="karta-okvir karta-oznake">
        {naKarti.map((l) => {
          const { x, y } = tacka(l.latitude, l.longitude);
          const jeAktivna = l.id === aktivna;
          return (
            <div
              key={l.id}
              data-id={l.id}
              className={`oznaka ${oblikVode(l.tip_vode)}${jeAktivna ? " aktivna" : ""}${natpisLevo(l, naKarti) ? " levo" : ""}`}
              style={{ left: procenat(x, SIRINA), top: procenat(y, VISINA) }}
              onMouseEnter={() => naPrelaz(l.id)}
              onMouseLeave={() => naPrelaz(null)}
            >
              <button
                type="button"
                aria-label={`${l.naziv}, polje ${polje(l.latitude, l.longitude)}`}
                aria-pressed={jeAktivna}
                onClick={() => naIzbor(l.id)}
                onFocus={() => naPrelaz(l.id)}
                onBlur={() => naPrelaz(null)}
              />
              {jeAktivna && <Link {...linkDo(l)} tabIndex={-1}>{l.naziv}</Link>}
            </div>
          );
        })}
      </div>
      <ul className="karta-legenda" aria-label="Oblik oznake prema tipu vode">
        {OBLICI.filter(([o]) => naKarti.some((l) => oblikVode(l.tip_vode) === o)).map(([o, naziv]) => (
          <li key={o}><span className={`znak ${o}`} aria-hidden="true" />{naziv}</li>
        ))}
      </ul>
      {izabrana && <Pregled lokacija={izabrana} linkDo={linkDo} />}
      <figcaption>
        {van > 0 && `${van} van okvira karte. `}
        Vodotokovi: <a href="https://www.openstreetmap.org/copyright">© OpenStreetMap</a>
      </figcaption>
    </figure>
  );
}

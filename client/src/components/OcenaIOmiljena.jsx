import { useState } from "react";
import { Link } from "react-router-dom";
import { dodajOmiljenu, oceniLokaciju, ukloniOmiljenu } from "../api/lokacije";
import { pratiLokaciju, prestaniDaPratis } from "../api/pracenje";
import { useAuth } from "../context/AuthContext";
import Ocena from "./Ocena";

const OCENE = [1, 2, 3, 4, 5];

export default function OcenaIOmiljena({ lokacija: l, naPromenu }) {
  const { korisnik, ucitava } = useAuth();
  const [zauzeto, postaviZauzeto] = useState(false);
  const [greska, postaviGresku] = useState("");
  const [prelaz, postaviPrelaz] = useState(0);
  const jeAutor = korisnik?.id === l.autor_id;

  async function posalji(zahtev) {
    postaviZauzeto(true);
    postaviGresku("");
    try {
      naPromenu(l.id, await zahtev());
    } catch (e) {
      postaviGresku(e.greska || "Promena nije sačuvana.");
    } finally {
      postaviZauzeto(false);
    }
  }

  return (
    <section className="ocenjivanje" aria-label="Ocena i omiljene">
      <p>
        {l.broj_ocena ? <Ocena prosek={l.prosecna_ocena} broj={l.broj_ocena} /> : "Još nema ocena"}
        {l.broj_omiljenih > 0 && <span className="pomoc"> · u omiljenima: {l.broj_omiljenih}</span>}
      </p>

      {!korisnik && !ucitava && (
        <p><Link to="/prijava" state={{ odakle: `/lokacije/${l.id}` }}>Prijavite se</Link> da ocenite, sačuvate ili pratite lokaciju.</p>
      )}

      {korisnik && (
        <div className="ocenjivanje-red">
          {jeAutor ? (
            <span className="pomoc">Ne možete oceniti svoju lokaciju.</span>
          ) : (
            <div role="group" aria-label="Vaša ocena" className="zvezde" onMouseLeave={() => postaviPrelaz(0)}>
              {OCENE.map((n) => (
                <button key={n} type="button" disabled={zauzeto} aria-label={`Ocena ${n}`} aria-pressed={l.moja_ocena === n}
                  className={n <= (prelaz || l.moja_ocena || 0) ? "puna" : undefined}
                  onMouseEnter={() => postaviPrelaz(n)} onClick={() => posalji(() => oceniLokaciju(l.id, n))}>
                  ★
                </button>
              ))}
              <span className="pomoc">{l.moja_ocena ? `Vaša ocena: ${l.moja_ocena}` : "Ocenite lokaciju"}</span>
            </div>
          )}
          <button type="button" className="sekundarno" disabled={zauzeto} aria-pressed={Boolean(l.omiljena)}
            onClick={() => posalji(() => (l.omiljena ? ukloniOmiljenu(l.id) : dodajOmiljenu(l.id)))}>
            <span aria-hidden="true">{l.omiljena ? "♥" : "♡"} </span>{l.omiljena ? "U omiljenima" : "Dodaj u omiljene"}
          </button>
          <button type="button" className="sekundarno" disabled={zauzeto} aria-pressed={Boolean(l.prati)}
            title="Dobijate obaveštenje kad neko ovde zabeleži ulov"
            onClick={() => posalji(() => (l.prati ? prestaniDaPratis(l.id) : pratiLokaciju(l.id)))}>
            {l.prati ? "Pratite" : "Prati"}
          </button>
        </div>
      )}
      {greska && <p className="greska" role="alert">{greska}</p>}
    </section>
  );
}

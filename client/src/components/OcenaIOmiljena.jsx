import { Link } from "react-router-dom";
import { dodajOmiljenu, oceniLokaciju, ukloniOmiljenu } from "../api/lokacije";
import { pratiLokaciju, prestaniDaPratis } from "../api/pracenje";
import { useAuth } from "../context/AuthContext";
import { useAkcija } from "../utils/useAkcija";
import Ikona from "./Ikona";
import Ocena from "./Ocena";
import Zvezde from "./Zvezde";

export default function OcenaIOmiljena({ lokacija: l, naPromenu }) {
  const { korisnik, ucitava } = useAuth();
  const { zauzeto, greska, pokreni } = useAkcija();
  const jeAutor = korisnik?.id === l.autor_id;

  // Server vraća samo promenjene podatke o lokaciji.
  const posalji = (zahtev) => pokreni(async () => naPromenu(l.id, await zahtev()), "Promena nije sačuvana.");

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
            <Zvezde ocena={l.moja_ocena} zauzeto={zauzeto} naOcenu={(n) => posalji(() => oceniLokaciju(l.id, n))} />
          )}
          <button type="button" className="sekundarno sa-ikonom" disabled={zauzeto} aria-pressed={Boolean(l.omiljena)}
            onClick={() => posalji(() => (l.omiljena ? ukloniOmiljenu(l.id) : dodajOmiljenu(l.id)))}>
            <Ikona oblik="srce" />{l.omiljena ? "U omiljenima" : "Dodaj u omiljene"}
          </button>
          <button type="button" className="sekundarno sa-ikonom" disabled={zauzeto} aria-pressed={Boolean(l.prati)}
            title="Dobijate obaveštenje kad neko ovde zabeleži ulov"
            onClick={() => posalji(() => (l.prati ? prestaniDaPratis(l.id) : pratiLokaciju(l.id)))}>
            <Ikona oblik="zvono" />{l.prati ? "Pratite" : "Prati"}
          </button>
        </div>
      )}
      {greska && <p className="greska" role="alert">{greska}</p>}
    </section>
  );
}

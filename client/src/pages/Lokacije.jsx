import { useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { sacuvaneLokacije, sveLokacije, urlSlikeLokacije } from "../api/lokacije";
import Filteri from "../components/Filteri";
import KartaReka from "../components/KartaReka";
import Ocena from "../components/Ocena";
import Popularne from "../components/Popularne";
import Sifra from "../components/Sifra";
import { IsecakKarte } from "../components/Vode";
import { useAuth } from "../context/AuthContext";
import { opisVode, polje } from "../utils/karta";
import { PRAZNI_FILTERI, brojLokacija, filtriraj, velikoSlovo } from "../utils/pretraga";

function Red({ lokacija: l, aktivna, izabrana, naPrelaz, naIzbor }) {
  return (
    <li
      id={`lokacija-${l.id}`}
      className={`red${aktivna ? " aktivan" : ""}${izabrana ? " izabran" : ""}`}
      onMouseEnter={() => naPrelaz(l.id)}
      onMouseLeave={() => naPrelaz(null)}
      onFocus={() => naPrelaz(l.id)}
      onBlur={() => naPrelaz(null)}
    >
      {l.slika
        ? <img className="red-slika" src={urlSlikeLokacije(l.slika)} alt="" />
        : <IsecakKarte lokacija={l} className="red-slika" />}
      <div>
        <h2><button type="button" aria-expanded={izabrana} onClick={() => naIzbor(l.id)}>{l.naziv}</button></h2>
        <p className="red-voda"><Sifra polje={polje(l.latitude, l.longitude)} /> {opisVode(l)}</p>
        <p className="red-uslovi">
          <span><span className="samo-citac">Riba: </span>{velikoSlovo(l.ciljne_ribe.join(", "))}</span>
          <span><span className="samo-citac">Najbolje vreme: </span>{velikoSlovo(l.sezona)}, {l.doba_dana}</span>
          <Ocena prosek={l.prosecna_ocena} broj={l.broj_ocena} />
        </p>
      </div>
    </li>
  );
}

export default function Lokacije() {
  const { korisnik } = useAuth();
  const [parametri, postaviParametre] = useSearchParams();
  const [lokacije, postaviLokacije] = useState(sacuvaneLokacije);
  const [greska, postaviGresku] = useState("");
  const [osvezeno, potvrdi] = useState(false);
  const [prelaz, postaviPrelaz] = useState(null);
  const lista = useRef(null);

  const filteri = Object.fromEntries(Object.keys(PRAZNI_FILTERI).map((k) => [k, parametri.get(k) || ""]));
  const ukljuceni = Object.values(filteri).some(Boolean);
  const prikazane = filtriraj(lokacije || [], filteri);
  const trazena = Number(parametri.get("lokacija"));
  const izabranaLokacija = prikazane.find((l) => l.id === trazena) || prikazane[0];
  const izabrana = izabranaLokacija?.id ?? null;
  const aktivna = prikazane.some((l) => l.id === prelaz) ? prelaz : izabrana;

  async function ucitaj() {
    postaviGresku("");
    try {
      postaviLokacije(await sveLokacije());
      potvrdi(true);
    } catch (e) {
      postaviGresku(e.greska || "Lokacije nisu učitane.");
    }
  }

  useEffect(() => {
    ucitaj();
  }, []);

  function postavi(ime, vrednost) {
    postaviParametre((stari) => {
      const novi = new URLSearchParams(stari);
      if (vrednost) novi.set(ime, vrednost);
      else novi.delete(ime);
      return novi;
    }, { replace: true });
  }

  function izaberiNaKarti(id) {
    postavi("lokacija", String(id));
    lista.current?.querySelector(`#lokacija-${id}`)?.scrollIntoView?.({ block: "nearest" });
  }

  function linkDo(l) {
    const povratak = new URLSearchParams(parametri);
    povratak.set("lokacija", l.id);
    return { to: `/lokacije/${l.id}`, state: { povratak: `/?${povratak}` } };
  }

  return (
    <div className="atlas">
      <title>Ribolovne lokacije</title>
      <KartaReka lokacije={prikazane} aktivna={aktivna} izabrana={izabranaLokacija} naPrelaz={postaviPrelaz} naIzbor={izaberiNaKarti} linkDo={linkDo} />
      <section className="indeks" aria-label="Indeks lokacija">
        <Filteri lokacije={lokacije || []} filteri={filteri} postavi={postavi} ukljuceni={ukljuceni}
          ponisti={() => postaviParametre({}, { replace: true })}
          broj={lokacije && (ukljuceni ? `${prikazane.length} od ${lokacije.length} mesta` : brojLokacija(lokacije.length))} />

        {osvezeno && lokacije?.length > 0 && <Popularne linkDo={linkDo} skriveno={ukljuceni} />}
        {greska && (
          <div className="prazno" role="alert">
            <p>{greska}</p>
            <button type="button" onClick={ucitaj}>Učitaj ponovo</button>
          </div>
        )}
        {!lokacije && !greska && <p className="prazno">Učitavanje…</p>}
        {lokacije?.length === 0 && (
          <div className="prazno">
            <p>Još niko nije upisao lokaciju.</p>
            {korisnik?.uloga === "autor" && <Link className="dugme" to="/moje-lokacije">Dodaj prvu lokaciju</Link>}
          </div>
        )}
        {lokacije?.length > 0 && prikazane.length === 0 && (
          <div className="prazno">
            <p>Nijedna lokacija ne ispunjava sve uslove. Uklonite neki filter ili potražite drugu vodu.</p>
            <button type="button" onClick={() => postaviParametre({}, { replace: true })}>Prikaži sve lokacije</button>
          </div>
        )}
        {prikazane.length > 0 && (
          <ul className="redovi" ref={lista} aria-label="Lokacije">
            {prikazane.map((l) => (
              <Red key={l.id} lokacija={l} aktivna={l.id === aktivna} izabrana={l.id === izabrana}
                naPrelaz={postaviPrelaz} naIzbor={(id) => postavi("lokacija", String(id))} />
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

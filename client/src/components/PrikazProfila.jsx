import AktivnostProfila from "./AktivnostProfila";
import Ikona from "./Ikona";
import OznakaUloge from "./OznakaUloge";
import UlogaProfila from "./UlogaProfila";
import ZaglavljeProfila from "./ZaglavljeProfila";

const POL = { muski: "Muški", zenski: "Ženski" };

const datum = (iso) =>
  new Date(iso).toLocaleDateString("sr-Latn-RS", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

function Podatak({ naziv, children }) {
  return <div><dt>{naziv}</dt><dd>{children}</dd></div>;
}

export default function PrikazProfila({ profil, poruka, naIzmenu }) {
  return (
    <div className="profil">
      <title>Moj profil | Ribolovne lokacije</title>
      <ZaglavljeProfila profil={profil}>
        <div className="profil-ime">
          <h1>{profil.ime} {profil.prezime}</h1>
          <OznakaUloge uloga={profil.uloga} />
        </div>
        <div className="profil-akcije">
          <button type="button" onClick={naIzmenu}>Izmeni podatke</button>
        </div>
      </ZaglavljeProfila>
      {poruka && <p className="uspeh" role="status">{poruka}</p>}
      <div className="profil-sadrzaj">
        <div>
          {/* Administrator ne beleži ulove, pa nema ni aktivnost. */}
          {profil.uloga !== "admin" && <AktivnostProfila autor={profil.uloga === "autor"} />}
          <UlogaProfila uloga={profil.uloga} />
        </div>
        <div className="profil-podaci">
          <section>
            <h2><Ikona oblik="osoba" />Lični podaci</h2>
            <dl>
              <Podatak naziv="Datum rođenja">{datum(profil.datum_rodjenja)}</Podatak>
              <Podatak naziv="Pol">{POL[profil.pol]}</Podatak>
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
      </div>
    </div>
  );
}

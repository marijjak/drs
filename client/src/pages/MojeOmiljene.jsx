import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { omiljeneLokacije, ukloniOmiljenu } from "../api/lokacije";
import OmiljenaLokacija from "../components/OmiljenaLokacija";
import PraznaStrana from "../components/PraznaStrana";
import { CrtezVoda } from "../components/Vode";
import ZaglavljeStrane from "../components/ZaglavljeStrane";
import jezero from "../slike/jezero.jpg";
import { useAkcija } from "../utils/useAkcija";

export default function MojeOmiljene() {
  const [lista, postaviListu] = useState(null);
  const [greskaUcitavanja, postaviGreskuUcitavanja] = useState("");
  const { zauzeto, greska: greskaUklanjanja, pokreni } = useAkcija();
  const greska = greskaUklanjanja || greskaUcitavanja;

  useEffect(() => {
    omiljeneLokacije()
      .then(postaviListu)
      .catch((e) => postaviGreskuUcitavanja(e.greska || "Omiljene lokacije nisu učitane."));
  }, []);

  const ukloni = (id) => pokreni(async () => {
    await ukloniOmiljenu(id);
    postaviListu((stara) => stara.filter((l) => l.id !== id));
  }, "Lokacija nije uklonjena.");

  return (
    <div className="strana">
      <title>Moje omiljene | Ribolovne lokacije</title>
      <CrtezVoda />
      <ZaglavljeStrane slika={jezero} naslov="Moje omiljene" opis="Mesta na koja se vraćate." />
      <div className="strana-sadrzaj">
        {greska && <p role="alert" className="greska">{greska}</p>}
        {!lista && !greska && <p>Učitavanje…</p>}
        {lista?.length === 0 && (
          <PraznaStrana ikona="srce" naslov="Još nemate omiljenih lokacija"
            opis="Na strani lokacije kliknite „Dodaj u omiljene“ i ona će vas čekati ovde.">
            <Link className="dugme" to="/">Pogledajte sve lokacije</Link>
          </PraznaStrana>
        )}
        {lista?.length > 0 && (
          <ul className="omiljene">
            {lista.map((l) => <OmiljenaLokacija key={l.id} lokacija={l} zauzeto={zauzeto} naUklanjanje={ukloni} />)}
          </ul>
        )}
      </div>
    </div>
  );
}

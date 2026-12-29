import { velikoSlovo } from "../utils/pretraga";
import { najcescaVrsta, najveciUlov, tezina } from "../utils/ulovi";

export default function BrojeviUlova({ ulovi }) {
  const najveci = najveciUlov(ulovi);
  const mesta = new Set(ulovi.map((u) => u.location_id)).size;
  return (
    <dl className="profil-brojevi">
      <div><dt>Zabeleženi ulovi</dt><dd>{ulovi.length}</dd></div>
      <div><dt>Najveći ulov</dt><dd>{tezina(najveci)}<small>{najveci.vrsta}</small></dd></div>
      <div><dt>Najčešća vrsta</dt><dd>{velikoSlovo(najcescaVrsta(ulovi))}</dd></div>
      <div><dt>Mesta sa ulovom</dt><dd>{mesta}</dd></div>
    </dl>
  );
}

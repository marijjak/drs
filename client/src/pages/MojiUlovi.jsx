import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { mojiUlovi } from "../api/ulovi";
import BrojeviUlova from "../components/BrojeviUlova";
import ListaUlova from "../components/ListaUlova";
import PraznaStrana from "../components/PraznaStrana";
import ZaglavljeStrane from "../components/ZaglavljeStrane";
import podVodom from "../slike/pod-vodom.jpg";

export default function MojiUlovi() {
  const [ulovi, postaviUlove] = useState(null);
  const [greska, postaviGresku] = useState("");

  const ucitaj = useCallback(async () => {
    postaviGresku("");
    try {
      postaviUlove(await mojiUlovi());
    } catch (e) {
      postaviGresku(e.greska || "Ulovi nisu učitani. Osvežite stranicu.");
    }
  }, []);

  useEffect(() => {
    ucitaj();
  }, [ucitaj]);

  return (
    <div className="strana">
      <title>Moji ulovi | Ribolovne lokacije</title>
      <ZaglavljeStrane slika={podVodom} naslov="Moji ulovi" opis="Vaš dnevnik sa vode, od najnovijeg ulova." />
      <div className="strana-sadrzaj">
        {greska && <p role="alert" className="greska">{greska}</p>}
        {!ulovi && !greska && <p>Učitavanje…</p>}
        {ulovi?.length === 0 && (
          <PraznaStrana ikona="riba" naslov="Još nemate zabeleženih ulova"
            opis="Izaberite lokaciju na kojoj ste pecali i na njenoj strani zabeležite ulov.">
            <Link className="dugme" to="/">Izaberite lokaciju</Link>
          </PraznaStrana>
        )}
        {ulovi?.length > 0 && (
          <>
            <BrojeviUlova ulovi={ulovi} />
            <ListaUlova ulovi={ulovi} osvezi={ucitaj} saLokacijom />
          </>
        )}
      </div>
    </div>
  );
}

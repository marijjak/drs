import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { mojiUlovi } from "../api/ulovi";
import ListaUlova from "../components/ListaUlova";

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
    <section className="kartica">
      <title>Moji ulovi | Ribolovne lokacije</title>
      <h1>Moji ulovi</h1>
      {greska && <p role="alert" className="greska">{greska}</p>}
      {!ulovi && !greska && <p>Učitavanje…</p>}
      {ulovi?.length === 0 && (
        <p>Još nemate zabeleženih ulova. <Link to="/">Izaberite lokaciju</Link> i na njenoj stranici zabeležite ulov.</p>
      )}
      {ulovi?.length > 0 && <ListaUlova ulovi={ulovi} osvezi={ucitaj} saLokacijom />}
    </section>
  );
}

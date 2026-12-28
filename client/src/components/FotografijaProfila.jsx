import { useRef, useState } from "react";
import { postaviSliku } from "../api/profil";
import { greskeSaServera } from "../utils/validacija";

const MAX_SLIKA = 2 * 1024 * 1024;

function proveriFotografiju(fajl) {
  if (!["image/jpeg", "image/png"].includes(fajl.type)) return "Dozvoljene su samo .jpg i .png slike.";
  return fajl.size > MAX_SLIKA ? "Slika može imati najviše 2 MB." : null;
}

export default function FotografijaProfila({ naPromenu }) {
  const [poruka, setPoruka] = useState(null);
  const izborFajla = useRef(null);

  async function posalji(fajl) {
    const greska = proveriFotografiju(fajl);
    if (greska) {
      setPoruka({ tip: "greska", tekst: greska });
      return;
    }
    setPoruka({ tip: "pomoc", tekst: "Šaljem fotografiju…" });
    try {
      naPromenu((await postaviSliku(fajl)).slika);
      setPoruka({ tip: "uspeh", tekst: "Fotografija je promenjena." });
    } catch (e) {
      setPoruka({ tip: "greska", tekst: greskeSaServera(e.greske).slika || e.greska || "Fotografija nije sačuvana." });
    }
  }

  async function izabrana(dogadjaj) {
    const ulaz = dogadjaj.target;
    if (ulaz.files[0]) await posalji(ulaz.files[0]);
    // Bez ovoga isti fajl ne bi mogao da se izabere ponovo.
    ulaz.value = "";
  }

  return (
    <div className="profil-fotografija">
      <button type="button" className="sekundarno" onClick={() => izborFajla.current.click()}>Promeni fotografiju</button>
      <input ref={izborFajla} type="file" accept="image/jpeg,image/png" hidden onChange={izabrana}
        aria-label="Izaberi fotografiju" />
      <p className="pomoc">Fotografija se šalje čim je izabereš (.jpg ili .png, do 2 MB). „Sačuvaj podatke” čuva ostala polja.</p>
      <p role="status" className={poruka?.tip}>{poruka?.tekst}</p>
    </div>
  );
}

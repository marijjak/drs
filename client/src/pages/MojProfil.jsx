import { useEffect, useState } from "react";
import { mojProfil } from "../api/profil";
import FormaProfila from "../components/FormaProfila";
import PrikazProfila from "../components/PrikazProfila";
import { useAuth } from "../context/AuthContext";

export default function MojProfil() {
  const { osveziKorisnika } = useAuth();
  const [profil, setProfil] = useState(null);
  const [izmena, setIzmena] = useState(false);
  const [poruka, setPoruka] = useState("");
  const [greska, setGreska] = useState("");

  useEffect(() => {
    mojProfil().then(setProfil).catch(() => setGreska("Profil nije moguće učitati."));
  }, []);

  function zapocniIzmenu() {
    setPoruka("");
    setIzmena(true);
  }

  function sacuvan(nov) {
    setProfil(nov);
    setIzmena(false);
    setPoruka("Podaci su sačuvani.");
    osveziKorisnika();
  }

  if (!profil) return <p className="stanje">{greska || "Učitavanje…"}</p>;
  if (!izmena) return <PrikazProfila profil={profil} poruka={poruka} naIzmenu={zapocniIzmenu} />;
  return (
    <FormaProfila profil={profil} naSacuvan={sacuvan} naOtkazi={() => setIzmena(false)}
      naSliku={(slika) => setProfil((stari) => ({ ...stari, slika }))} />
  );
}

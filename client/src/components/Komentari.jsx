import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { posaljiZahtev } from "../api/klijent";
import { urlSlikeLokacije } from "../api/lokacije";
import Polje from "./Polje";

export default function Komentari({ id, korisnik }) {
  const url = "/api/locations/" + id + "/comments";
  const [lista, postavi] = useState(null);
  const [greska, prijavi] = useState("");
  const [polja, oznaci] = useState({});
  const [salje, cekaj] = useState(false);

  useEffect(() => {
    let aktivno = true;
    posaljiZahtev("GET", url)
      .then(({ komentari }) => aktivno && postavi(komentari))
      .catch(() => aktivno && prijavi("Komentari nisu učitani."));
    return () => { aktivno = false; };
  }, [url]);

  async function objavi(e) {
    e.preventDefault();
    const forma = e.currentTarget;
    const unos = new FormData(forma);
    const slika = unos.get("slika");
    const podaci = { naslov: unos.get("naslov").trim(), tekst: unos.get("tekst").trim() };
    const greske = {};
    if (!podaci.naslov) greske.naslov = "Unesite naslov.";
    if (!podaci.tekst) greske.tekst = "Unesite tekst komentara.";
    if (slika.name && (!/\.(png|jpe?g)$/i.test(slika.name) || !slika.size || slika.size > 2097152)) {
      greske.slika = "Izaberite JPG ili PNG sliku do 2 MB.";
    }
    prijavi("");
    oznaci(greske);
    if (Object.keys(greske).length) return;
    let telo = podaci;
    if (slika.name) {
      telo = new FormData();
      telo.append("podaci", JSON.stringify(podaci));
      telo.append("slika", slika);
    }
    cekaj(true);
    try {
      const novi = await posaljiZahtev("POST", url, telo);
      postavi(stari => [novi, ...stari]);
      forma.reset();
    } catch (err) {
      if (err.greske?.slika) oznaci({ slika: err.greske.slika[0] });
      else prijavi(err.greska || "Komentar nije objavljen.");
    } finally {
      cekaj(false);
    }
  }

  return (
    <section className="lokacija-ulovi komentari">
      <h2>Komentari</h2>
      {greska && <p role="alert" className="greska">{greska}</p>}
      {!lista && !greska && <p>Učitavanje…</p>}
      {!korisnik && <p><Link to="/prijava">Prijavite se</Link> da ostavite komentar.</p>}
      {lista && ["autor", "ribolovac"].includes(korisnik?.uloga) && (
        <form onSubmit={objavi} noValidate>
          <Polje naziv="Naslov" name="naslov" maxLength={120} required greska={polja.naslov} />
          <Polje naziv="Tekst komentara" name="tekst" viseredno rows={3} maxLength={3000} required greska={polja.tekst} />
          <Polje naziv="Slika (opciono)" name="slika" type="file" accept="image/jpeg,image/png"
            pomoc="JPG ili PNG do 2 MB" greska={polja.slika} />
          <button disabled={salje}>{salje ? "Slanje…" : "Objavi komentar"}</button>
        </form>
      )}
      {lista?.length === 0 && <p>Još nema komentara.</p>}
      {lista?.map(k => (
        <article key={k.id}>
          <small>{k.korisnik} · {new Date(k.datum).toLocaleString("sr-Latn-RS")}</small>
          <h3>{k.naslov}</h3>
          <p>{k.tekst}</p>
          {k.slika && <img loading="lazy" src={urlSlikeLokacije(k.slika)} alt={k.naslov} />}
        </article>
      ))}
    </section>
  );
}

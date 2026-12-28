import { useEffect, useState } from "react";

// Učitava jedan podatak nezavisno od ostalih na strani. "ucitaj" mora biti funkcija van komponente.
export function useUcitavanje(ucitaj, poruka) {
  const [stanje, setStanje] = useState({ podaci: null, greska: "" });

  useEffect(() => {
    ucitaj()
      .then((podaci) => setStanje({ podaci, greska: "" }))
      .catch((e) => setStanje({ podaci: null, greska: e.greska || poruka }));
  }, [ucitaj, poruka]);

  return stanje;
}

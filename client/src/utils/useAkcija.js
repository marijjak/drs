import { useState } from "react";

// Izvršava jednu po jednu akciju ka serveru i pamti da li je u toku i zašto nije uspela.
export function useAkcija() {
  const [zauzeto, postaviZauzeto] = useState(false);
  const [greska, postaviGresku] = useState("");

  async function pokreni(akcija, poruka) {
    postaviZauzeto(true);
    postaviGresku("");
    try {
      await akcija();
    } catch (e) {
      postaviGresku(e.greska || poruka);
    } finally {
      postaviZauzeto(false);
    }
  }

  return { zauzeto, greska, pokreni };
}

import { API_URL, posaljiZahtev, uzmiToken } from "./klijent";

const PONOVO_ZA = 5000;
const NEISPRAVAN_TOKEN = 1008;

export const pratiLokaciju = (id) => posaljiZahtev("POST", `/api/locations/${id}/follow`);

export const prestaniDaPratis = (id) => posaljiZahtev("DELETE", `/api/locations/${id}/follow`);

// Zove naNovUlov za svaki ulov na lokacijama koje korisnik prati. Vraća funkciju koja zatvara vezu.
export function slusajNoveUlove(naNovUlov) {
  let ws;
  let tajmer;
  let zatvoreno = false;

  function povezi() {
    const adresa = API_URL.replace(/^http/, "ws");
    ws = new WebSocket(`${adresa}/ws/notifications?token=${encodeURIComponent(uzmiToken())}`);
    ws.onmessage = (dogadjaj) => {
      const poruka = JSON.parse(dogadjaj.data);
      if (poruka.tip === "nov_ulov") naNovUlov(poruka);
    };
    // Kad se veza prekine (npr. server se ponovo pokrene), pokušava se opet, osim ako je token odbijen.
    ws.onclose = ({ code }) => {
      if (!zatvoreno && code !== NEISPRAVAN_TOKEN) tajmer = setTimeout(povezi, PONOVO_ZA);
    };
  }

  povezi();
  return () => {
    zatvoreno = true;
    clearTimeout(tajmer);
    ws.close();
  };
}

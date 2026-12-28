// Veza između obaveštenja i otvorene stranice lokacije, da ne moraju da znaju jedno za drugo.
const DOGADJAJ = "nov-ulov";

export const objaviNovUlov = (ulov) => window.dispatchEvent(new CustomEvent(DOGADJAJ, { detail: ulov }));

// Vraća funkciju koja prekida slušanje.
export function naNovUlov(uradi) {
  const slusaj = ({ detail }) => uradi(detail);
  window.addEventListener(DOGADJAJ, slusaj);
  return () => window.removeEventListener(DOGADJAJ, slusaj);
}

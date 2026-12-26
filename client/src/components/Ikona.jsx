const OBLICI = {
  osoba: <><circle cx="12" cy="8" r="4" /><path d="M4 21c1.5-4.5 4.5-6.5 8-6.5s6.5 2 8 6.5" /></>,
  kontakt: <><rect x="3" y="5" width="18" height="14" rx="2" /><path d="m4 7 8 6 8-6" /></>,
  autor: <><path d="M12 21s-6.5-6-6.5-11A6.5 6.5 0 0 1 18.5 10c0 5-6.5 11-6.5 11Z" /><circle cx="12" cy="10" r="2.4" /></>,
};

export default function Ikona({ oblik }) {
  return <svg className="ikona" viewBox="0 0 24 24" aria-hidden="true">{OBLICI[oblik]}</svg>;
}

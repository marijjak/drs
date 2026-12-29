const OBLICI = {
  osoba: <><circle cx="12" cy="8" r="4" /><path d="M4 21c1.5-4.5 4.5-6.5 8-6.5s6.5 2 8 6.5" /></>,
  kontakt: <><rect x="3" y="5" width="18" height="14" rx="2" /><path d="m4 7 8 6 8-6" /></>,
  riba: <><path d="M2 12c3-4.6 6.7-6.6 10.6-6.6 2.9 0 5 1.5 6.6 3.7L22.5 6v12l-3.3-3.1c-1.6 2.2-3.7 3.7-6.6 3.7C8.7 18.6 5 16.6 2 12z" /><circle cx="7.6" cy="11" r="0.6" /></>,
  srce: <path d="M12 20.5S3.5 15.6 3.5 9.4A4.6 4.6 0 0 1 12 7a4.6 4.6 0 0 1 8.5 2.4c0 6.2-8.5 11.1-8.5 11.1Z" />,
  zvono: <><path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 2h-15l1.5-2Z" /><path d="M10 21.2h4" /></>,
  autor: <><path d="M12 21s-6.5-6-6.5-11A6.5 6.5 0 0 1 18.5 10c0 5-6.5 11-6.5 11Z" /><circle cx="12" cy="10" r="2.4" /></>,
};

export default function Ikona({ oblik }) {
  return <svg className="ikona" viewBox="0 0 24 24" aria-hidden="true">{OBLICI[oblik]}</svg>;
}

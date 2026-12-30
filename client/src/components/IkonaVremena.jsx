import { grupaVremena } from "../utils/prognoza";

const OBLAK = <path className="oblak" d="M7 17.5a4 4 0 0 1-.4-8 5.6 5.6 0 0 1 10.7 1.3 3.4 3.4 0 0 1 .2 6.7H7Z" />;
const SUNCE = "M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M18.7 5.3l-1.4 1.4M6.7 17.3l-1.4 1.4";

const CRTEZI = {
  vedro: <g className="sunce"><circle cx="12" cy="12" r="4.4" /><path d={SUNCE} /></g>,
  promenljivo: <><g className="sunce"><circle cx="16.4" cy="7.2" r="3.2" /><path d="M16.4 1.2v1.2M22.4 7.2h-1.2M20.6 3l-.8.8" /></g>{OBLAK}</>,
  oblacno: OBLAK,
  magla: <path d="M4 7h16M4 11h11M7 15h13M4 19h12" />,
  kisa: <><g transform="translate(0 -3)">{OBLAK}</g><path className="kapi" d="m8.5 17-1 3.5M12.5 17l-1 3.5M16.5 17l-1 3.5" /></>,
  sneg: <><g transform="translate(0 -3)">{OBLAK}</g><path d="M8 18v.01M12 18v.01M16 18v.01M10 21v.01M14 21v.01" strokeWidth="2.6" /></>,
  grmljavina: <><g transform="translate(0 -3)">{OBLAK}</g><path className="sunce" d="m12.8 12.5-2.6 4h3.4L11 21" /></>,
};

export default function IkonaVremena({ kod }) {
  return <svg className="ikona ikona-vremena" viewBox="0 0 24 24" aria-hidden="true">{CRTEZI[grupaVremena(kod)]}</svg>;
}

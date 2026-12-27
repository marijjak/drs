const ULOGE = { ribolovac: "Ribolovac", autor: "Autor", admin: "Administrator" };

export default function OznakaUloge({ uloga }) {
  return <span className={`oznaka-uloge ${uloga}`}>{ULOGE[uloga]}</span>;
}

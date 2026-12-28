import nocniRibolov from "../slike/nocni-ribolov.jpg";
import Avatar from "./Avatar";

export default function ZaglavljeProfila({ profil, children }) {
  return (
    <header className="profil-vrh">
      <img className="profil-naslovna" src={nocniRibolov} alt="" />
      <div className="profil-red">
        <Avatar osoba={profil} className="veliki" />
        {children}
      </div>
    </header>
  );
}

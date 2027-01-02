import { Link, Route, Routes } from "react-router-dom";
import Navbar from "./components/Navbar";
import Obavestenja from "./components/Obavestenja";
import ProtectedRoute from "./components/ProtectedRoute";
import AdminKorisnici from "./pages/AdminKorisnici";
import AdminPregled from "./pages/AdminPregled";
import AdminZahtevi from "./pages/AdminZahtevi";
import Autor from "./pages/Autor";
import Lokacija from "./pages/Lokacija";
import Lokacije from "./pages/Lokacije";
import MojeLokacije from './pages/MojeLokacije';
import MojeOmiljene from "./pages/MojeOmiljene";
import MojiUlovi from "./pages/MojiUlovi";
import MojProfil from "./pages/MojProfil";
import Prijava from "./pages/Prijava";
import Registracija from "./pages/Registracija";

export default function App() {
  return (
    <>
      <Navbar />
      <main>
        <Routes>
          <Route path="/" element={<Lokacije />} />
          <Route path="/autori/:id" element={<Autor />} />
          <Route path="/lokacije/:id" element={<Lokacija />} />
          <Route path="/prijava" element={<Prijava />} />
          <Route path="/registracija" element={<Registracija />} />
          <Route element={<ProtectedRoute />}>
            <Route path="/profil" element={<MojProfil />} />
            <Route path="/omiljene" element={<MojeOmiljene />} />
          </Route>
          <Route element={<ProtectedRoute uloge={["ribolovac", "autor"]} />}>
            <Route path="/moji-ulovi" element={<MojiUlovi />} />
          </Route>
          <Route element={<ProtectedRoute uloge={["autor"]} />}>
            <Route path="/moje-lokacije" element={<MojeLokacije />} />
          </Route>
          <Route element={<ProtectedRoute uloge={["admin"]} />}>
            <Route path="/admin" element={<AdminPregled />} />
            <Route path="/admin/korisnici" element={<AdminKorisnici />} />
            <Route path="/admin/zahtevi" element={<AdminZahtevi />} />
          </Route>
          <Route
            path="*"
            element={
              <section className="stanje">
                <h1>Stranica ne postoji</h1>
                <Link to="/">Nazad na lokacije</Link>
              </section>
            }
          />
        </Routes>
      </main>
      <Obavestenja />
    </>
  );
}

import { Link, Route, Routes } from "react-router-dom";
import Navbar from "./components/Navbar";
import ProtectedRoute from "./components/ProtectedRoute";
import AdminKorisnici from "./pages/AdminKorisnici";
import AdminZahtevi from "./pages/AdminZahtevi";
import MojeLokacije from './pages/MojeLokacije';
import MojProfil from "./pages/MojProfil";
import Pocetna from "./pages/Pocetna";
import Prijava from "./pages/Prijava";
import Registracija from "./pages/Registracija";

export default function App() {
  return (
    <>
      <Navbar />
      <main>
        <Routes>
          <Route path="/" element={<Pocetna />} />
          <Route path="/prijava" element={<Prijava />} />
          <Route path="/registracija" element={<Registracija />} />
          <Route element={<ProtectedRoute />}>
            <Route path="/profil" element={<MojProfil />} />
          </Route>
          <Route element={<ProtectedRoute uloge={["autor"]} />}>
            <Route path="/moje-lokacije" element={<MojeLokacije />} />
          </Route>
          <Route element={<ProtectedRoute uloge={["admin"]} />}>
            <Route path="/admin/korisnici" element={<AdminKorisnici />} />
            <Route path="/admin/zahtevi" element={<AdminZahtevi />} />
          </Route>
          <Route
            path="*"
            element={
              <section className="stanje">
                <h1>Stranica ne postoji</h1>
                <Link to="/">Nazad na početnu</Link>
              </section>
            }
          />
        </Routes>
      </main>
    </>
  );
}

import json
import os
from datetime import date, datetime, timedelta

import pytest
from sqlalchemy.exc import IntegrityError

from extensions import db
from models.catch import Catch
from models.location import Location
from models.role_request import RoleRequest
from sockets import admin_ws


class LazniSocket:
    def __init__(self):
        self.poslato = []

    def send(self, poruka):
        self.poslato.append(poruka)


@pytest.fixture
def admin_socket(monkeypatch):
    """Jedan otvoren admin WebSocket."""
    socket = LazniSocket()
    monkeypatch.setattr(admin_ws, "admin_sockets", [socket])
    return socket


ADMIN_RUTE = [
    ("get", "/api/admin/stats"),
    ("post", "/api/admin/reports"),
    ("get", "/api/admin/reports/1"),
    ("get", "/api/admin/reports/1/pdf"),
    ("get", "/api/admin/users"),
    ("delete", "/api/admin/users/1"),
    ("get", "/api/admin/role-requests"),
    ("put", "/api/admin/role-requests/1"),
]


@pytest.mark.parametrize("uloga", ["ribolovac", "autor"])
@pytest.mark.parametrize("metoda, putanja", ADMIN_RUTE)
def test_ne_admin_dobija_403(client, prijava, napravi_korisnika, uloga, metoda, putanja):
    prijava(napravi_korisnika(uloga=uloga))

    odgovor = getattr(client, metoda)(putanja, json={})

    assert odgovor.status_code == 403


@pytest.mark.parametrize("metoda, putanja", ADMIN_RUTE)
def test_neprijavljen_na_admin_rutama_dobija_401(client, prijava, metoda, putanja):
    prijava(None)
    assert getattr(client, metoda)(putanja, json={}).status_code == 401


def test_admin_vidi_sve_korisnike(client, prijava, napravi_korisnika):
    admin = napravi_korisnika(uloga="admin")
    napravi_korisnika()
    prijava(admin)

    odgovor = client.get("/api/admin/users")

    assert odgovor.status_code == 200
    assert len(odgovor.json) == 2


def test_admin_brise_korisnika_i_njegove_zahteve(client, prijava, napravi_korisnika):
    admin = napravi_korisnika(uloga="admin")
    ribolovac = napravi_korisnika()
    prijava(ribolovac)
    client.post("/api/users/me/role-request")
    prijava(admin)

    odgovor = client.delete(f"/api/admin/users/{ribolovac.id}")

    assert odgovor.status_code == 204
    assert client.get("/api/admin/users").json[0]["id"] == admin.id
    assert RoleRequest.query.count() == 0


@pytest.fixture
def lokacija_sa_slikama(app, napravi_korisnika):
    """Autor i ribolovac sa profilnim slikama, lokacija i po jedan ulov oba korisnika na njoj."""
    os.makedirs(app.config["UPLOAD_FOLDER"])

    def slika(ime):
        open(os.path.join(app.config["UPLOAD_FOLDER"], ime), "w").close()
        return ime

    autor = napravi_korisnika("autor", slika=slika("autor.png"))
    ribolovac = napravi_korisnika(slika=slika("ribolovac.png"))
    lokacija = Location(
        autor_id=autor.id, naziv="Dunav", latitude=45.25, longitude=19.84, tip_vode="reka",
        ciljne_ribe=["som"], sezona="leto", doba_dana="jutro", trajanje_izleta="3 sata",
        tezina="srednji", broj_ribolovaca=2, oprema_mamci="kukuruz", tehnika="plovak",
        slika=slika("lokacija.png"),
    )
    lokacija.ulovi = [
        Catch(user_id=korisnik.id, vrsta="som", tezina_kg=5, duzina_cm=80, datum=date(2026, 6, 14),
              slika=slika(f"ulov-{korisnik.uloga}.png"))
        for korisnik in (autor, ribolovac)
    ]
    db.session.add(lokacija)
    db.session.commit()
    return {"autor": autor.id, "ribolovac": ribolovac.id}


@pytest.mark.parametrize("obrisan, preostale", [
    ("autor", {"ribolovac.png"}),
    ("ribolovac", {"autor.png", "lokacija.png", "ulov-autor.png"}),
])
def test_brisanje_korisnika_brise_slike_i_kes(
    client, app, prijava, napravi_korisnika, lokacija_sa_slikama, monkeypatch, obrisan, preostale
):
    pozivi = []
    monkeypatch.setattr("services.korisnici.invalidate_location_caches", lambda: pozivi.append("kes"))
    prijava(napravi_korisnika("admin"))

    odgovor = client.delete(f"/api/admin/users/{lokacija_sa_slikama[obrisan]}")

    assert odgovor.status_code == 204
    assert set(os.listdir(app.config["UPLOAD_FOLDER"])) == preostale
    assert pozivi == ["kes"]


def test_admin_ne_moze_da_obrise_sebe(client, prijava, napravi_korisnika):
    admin = napravi_korisnika(uloga="admin")
    prijava(admin)
    assert client.delete(f"/api/admin/users/{admin.id}").status_code == 400


def test_brisanje_nepostojeceg_korisnika_vraca_404(client, prijava, napravi_korisnika):
    prijava(napravi_korisnika(uloga="admin"))
    assert client.delete("/api/admin/users/999").status_code == 404


# --- zahtev za ulogu autora ---

def test_ribolovac_salje_zahtev_i_admini_ga_vide_uzivo(client, prijava, napravi_korisnika, admin_socket):
    ribolovac = napravi_korisnika()
    prijava(ribolovac)

    odgovor = client.post("/api/users/me/role-request")

    assert odgovor.status_code == 201
    assert odgovor.json["status"] == "na_cekanju"
    poruka = json.loads(admin_socket.poslato[0])
    assert poruka["tip"] == "nov_zahtev_za_ulogu"
    assert poruka["korisnik_id"] == ribolovac.id


def test_dupli_zahtev_za_ulogu_vraca_400(client, prijava, napravi_korisnika):
    prijava(napravi_korisnika())
    assert client.post("/api/users/me/role-request").status_code == 201

    odgovor = client.post("/api/users/me/role-request")

    assert odgovor.status_code == 400
    assert RoleRequest.query.count() == 1


def test_autor_ne_moze_da_trazi_ulogu_autora(client, prijava, napravi_korisnika):
    prijava(napravi_korisnika(uloga="autor"))
    assert client.post("/api/users/me/role-request").status_code == 400


def _zahtev(client, prijava, napravi_korisnika):
    ribolovac = napravi_korisnika()
    prijava(ribolovac)
    zahtev_id = client.post("/api/users/me/role-request").json["id"]
    prijava(napravi_korisnika(uloga="admin"))
    return ribolovac, zahtev_id


@pytest.fixture
def mejlovi(monkeypatch):
    poslati = []
    monkeypatch.setattr("routes.admin.send_email", lambda *mejl: poslati.append(mejl))
    return poslati


@pytest.mark.parametrize("telo, naslov, deo_teksta", [
    ({"odluka": "odobren"}, "Zahtev za ulogu autora je odobren", "objavljujete ribolovne lokacije"),
    ({"odluka": "odbijen", "razlog": "Nepotpun profil."}, "Zahtev za ulogu autora je odbijen", "Nepotpun profil."),
])
def test_korisnik_dobija_mejl_o_odluci(client, prijava, napravi_korisnika, mejlovi, telo, naslov, deo_teksta):
    ribolovac, zahtev_id = _zahtev(client, prijava, napravi_korisnika)

    client.put(f"/api/admin/role-requests/{zahtev_id}", json=telo)

    [(primalac, poslat_naslov, tekst)] = mejlovi
    assert (primalac, poslat_naslov) == (ribolovac.email, naslov)
    assert deo_teksta in tekst


def test_neispravna_odluka_ne_salje_mejl(client, prijava, napravi_korisnika, mejlovi):
    _, zahtev_id = _zahtev(client, prijava, napravi_korisnika)

    client.put(f"/api/admin/role-requests/{zahtev_id}", json={"odluka": "odbijen"})

    assert mejlovi == []


def test_odobravanje_menja_ulogu_u_autor(client, prijava, napravi_korisnika):
    ribolovac, zahtev_id = _zahtev(client, prijava, napravi_korisnika)

    odgovor = client.put(f"/api/admin/role-requests/{zahtev_id}", json={"odluka": "odobren"})

    assert odgovor.status_code == 200
    assert odgovor.json["status"] == "odobren"
    assert odgovor.json["datum_odluke"] is not None
    assert ribolovac.uloga == "autor"


def test_odbijanje_sa_razlogom(client, prijava, napravi_korisnika):
    ribolovac, zahtev_id = _zahtev(client, prijava, napravi_korisnika)

    odgovor = client.put(
        f"/api/admin/role-requests/{zahtev_id}", json={"odluka": "odbijen", "razlog": "Nepotpun profil."}
    )

    assert odgovor.status_code == 200
    assert odgovor.json["razlog_odbijanja"] == "Nepotpun profil."
    assert ribolovac.uloga == "ribolovac"


@pytest.mark.parametrize("telo", [
    {"odluka": "odbijen"},
    {"odluka": "odbijen", "razlog": ""},
    {"odluka": "odbijen", "razlog": "   "},
    {"odluka": "odbijen", "razlog": None},
])
def test_odbijanje_bez_razloga_vraca_400(client, prijava, napravi_korisnika, telo):
    _, zahtev_id = _zahtev(client, prijava, napravi_korisnika)

    odgovor = client.put(f"/api/admin/role-requests/{zahtev_id}", json=telo)

    assert odgovor.status_code == 400
    assert "razlog" in odgovor.json["greske"]


def test_nepoznata_odluka_vraca_400(client, prijava, napravi_korisnika):
    _, zahtev_id = _zahtev(client, prijava, napravi_korisnika)
    assert client.put(f"/api/admin/role-requests/{zahtev_id}", json={"odluka": "mozda"}).status_code == 400


def test_vec_obradjen_zahtev_ne_moze_ponovo(client, prijava, napravi_korisnika):
    _, zahtev_id = _zahtev(client, prijava, napravi_korisnika)
    client.put(f"/api/admin/role-requests/{zahtev_id}", json={"odluka": "odobren"})

    odgovor = client.put(
        f"/api/admin/role-requests/{zahtev_id}", json={"odluka": "odbijen", "razlog": "x"}
    )

    assert odgovor.status_code == 400


def test_odbijanje_drugog_zahteva_ne_oduzima_ulogu_autora(client, prijava, napravi_korisnika):
    ribolovac, prvi_id = _zahtev(client, prijava, napravi_korisnika)
    # Dupli zahtev koji je nekako već u bazi (na_cekanju_za je prazno, pa ga unique ne zaustavlja).
    drugi = RoleRequest(user_id=ribolovac.id)
    db.session.add(drugi)
    db.session.commit()

    client.put(f"/api/admin/role-requests/{prvi_id}", json={"odluka": "odobren"})
    odgovor = client.put(
        f"/api/admin/role-requests/{drugi.id}", json={"odluka": "odbijen", "razlog": "Duplikat."}
    )

    assert odgovor.status_code == 200
    assert ribolovac.uloga == "autor"


def test_baza_ne_dozvoljava_dva_zahteva_na_cekanju(napravi_korisnika):
    korisnik = napravi_korisnika()
    db.session.add(RoleRequest(user_id=korisnik.id, na_cekanju_za=korisnik.id))
    db.session.commit()

    db.session.add(RoleRequest(user_id=korisnik.id, na_cekanju_za=korisnik.id))
    with pytest.raises(IntegrityError):
        db.session.commit()
    db.session.rollback()


def test_istovremeni_dupli_zahtev_vraca_400(client, prijava, napravi_korisnika, monkeypatch):
    prijava(napravi_korisnika())
    client.post("/api/users/me/role-request")
    # Kao da je provera prošla pre nego što je prvi zahtev upisan.
    monkeypatch.setattr("routes.users.proveri_moze_da_posalje", lambda *args: None)

    odgovor = client.post("/api/users/me/role-request")

    assert odgovor.status_code == 400
    assert "greska" in odgovor.json
    assert RoleRequest.query.count() == 1


def test_posle_odbijanja_moze_nov_zahtev(client, prijava, napravi_korisnika):
    ribolovac, zahtev_id = _zahtev(client, prijava, napravi_korisnika)
    client.put(f"/api/admin/role-requests/{zahtev_id}", json={"odluka": "odbijen", "razlog": "x"})
    prijava(ribolovac)

    assert client.post("/api/users/me/role-request").status_code == 201


def _je_sada_u_utc(tekst):
    vreme = datetime.fromisoformat(tekst)
    return vreme.utcoffset() == timedelta(0) and abs(vreme.replace(tzinfo=None) - datetime.utcnow()) < timedelta(minutes=1)


def test_vremena_se_salju_sa_utc_zonom(client, prijava, napravi_korisnika, admin_socket):
    _, zahtev_id = _zahtev(client, prijava, napravi_korisnika)

    iz_liste = client.get("/api/admin/role-requests").json[0]
    odluka = client.put(f"/api/admin/role-requests/{zahtev_id}", json={"odluka": "odobren"}).json

    assert _je_sada_u_utc(json.loads(admin_socket.poslato[0])["vreme"])
    assert _je_sada_u_utc(iz_liste["datum_zahteva"])
    assert iz_liste["datum_odluke"] is None
    assert _je_sada_u_utc(odluka["datum_odluke"])


def test_lista_zahteva_sa_filterom(client, prijava, napravi_korisnika):
    _, zahtev_id = _zahtev(client, prijava, napravi_korisnika)

    svi = client.get("/api/admin/role-requests").json
    na_cekanju = client.get("/api/admin/role-requests?status=na_cekanju").json
    odobreni = client.get("/api/admin/role-requests?status=odobren").json

    assert [z["id"] for z in svi] == [zahtev_id]
    assert svi[0]["ime"] == "Pera Perić"
    assert len(na_cekanju) == 1 and odobreni == []


def test_nepostojeci_zahtev_vraca_404(client, prijava, napravi_korisnika):
    prijava(napravi_korisnika(uloga="admin"))
    assert client.put("/api/admin/role-requests/999", json={"odluka": "odobren"}).status_code == 404

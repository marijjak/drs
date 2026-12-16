import json

import pytest

from models.role_request import RoleRequest
from sockets import admin_ws


class LazniSocket:
    def __init__(self):
        self.poslato = []

    def send(self, poruka):
        self.poslato.append(poruka)


ADMIN_RUTE = [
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


def test_admin_ne_moze_da_obrise_sebe(client, prijava, napravi_korisnika):
    admin = napravi_korisnika(uloga="admin")
    prijava(admin)
    assert client.delete(f"/api/admin/users/{admin.id}").status_code == 400


def test_brisanje_nepostojeceg_korisnika_vraca_404(client, prijava, napravi_korisnika):
    prijava(napravi_korisnika(uloga="admin"))
    assert client.delete("/api/admin/users/999").status_code == 404


# --- zahtev za ulogu autora ---

def test_ribolovac_salje_zahtev_i_admini_ga_vide_uzivo(client, prijava, napravi_korisnika):
    socket = LazniSocket()
    admin_ws.admin_sockets[:] = [socket]
    ribolovac = napravi_korisnika()
    prijava(ribolovac)

    odgovor = client.post("/api/users/me/role-request")

    assert odgovor.status_code == 201
    assert odgovor.json["status"] == "na_cekanju"
    poruka = json.loads(socket.poslato[0])
    assert poruka["tip"] == "nov_zahtev_za_ulogu"
    assert poruka["korisnik_id"] == ribolovac.id
    admin_ws.admin_sockets[:] = []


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

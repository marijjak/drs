from datetime import timedelta

import pytest
from flask_jwt_extended import create_access_token
from redis.exceptions import ConnectionError as RedisConnectionError

import auth_veza
from extensions import db
from models.user import User
from sockets.admin_ws import je_admin_token

NOV = {
    "ime": "Mika", "prezime": "Mikić", "email": "mika@primer.rs", "lozinka": "Lozinka123",
    "datum_rodjenja": "1992-04-10", "pol": "muski", "drzava": "Srbija",
    "ulica": "Dunavska", "broj": "7",
}


def _prijavi(client, email=NOV["email"], lozinka=NOV["lozinka"]):
    return client.post("/api/auth/login", json={"email": email, "lozinka": lozinka})


def _zaglavlje(token):
    return {"Authorization": f"Bearer {token}"}


def test_registracija(client):
    odgovor = client.post("/api/auth/register", json=NOV)

    assert odgovor.status_code == 201
    assert odgovor.json["uloga"] == "ribolovac"
    assert not [polje for polje in odgovor.json if "lozinka" in polje]


def test_lozinka_se_cuva_hesovana(client):
    client.post("/api/auth/register", json=NOV)

    korisnik = User.query.one()

    assert NOV["lozinka"] not in korisnik.lozinka_hash
    assert korisnik.proveri_lozinku(NOV["lozinka"])


@pytest.mark.parametrize("email", ["mika@primer.rs", "MIKA@primer.rs", " mika@primer.rs "])
def test_dupli_email_vraca_409(client, email):
    client.post("/api/auth/register", json=NOV)

    odgovor = client.post("/api/auth/register", json={**NOV, "email": email})

    assert odgovor.status_code == 409
    assert "email" in odgovor.json["greske"]
    assert User.query.count() == 1


@pytest.mark.parametrize("polje", list(NOV))
def test_registracija_bez_obaveznog_polja(client, polje):
    podaci = {k: v for k, v in NOV.items() if k != polje}

    odgovor = client.post("/api/auth/register", json=podaci)

    assert odgovor.status_code == 400
    assert polje in odgovor.json["greske"]


@pytest.mark.parametrize("izmena", [
    {"email": "nije-email"},
    {"lozinka": "kratka"},
    {"datum_rodjenja": "2999-01-01"},
    {"pol": "nesto"},
    {"drzava": "   "},
    {"ulica": "   "},
    {"broj": " "},
    {"uloga": "admin"},
])
def test_registracija_sa_neispravnim_podacima(client, izmena):
    odgovor = client.post("/api/auth/register", json={**NOV, **izmena})

    assert odgovor.status_code == 400
    assert list(izmena)[0] in odgovor.json["greske"]
    assert User.query.count() == 0


@pytest.mark.parametrize("telo", [None, [], "tekst", 5])
def test_telo_koje_nije_objekat_vraca_400(client, telo):
    assert client.post("/api/auth/register", json=telo).status_code == 400
    assert client.post("/api/auth/login", json=telo).status_code == 400


def test_prijava_vraca_token_koji_radi(client):
    client.post("/api/auth/register", json=NOV)

    odgovor = _prijavi(client, email="MIKA@primer.rs")

    assert odgovor.status_code == 200
    profil = client.get("/api/users/me", headers=_zaglavlje(odgovor.json["token"]))
    assert profil.status_code == 200
    assert profil.json["email"] == NOV["email"]


def test_pogresna_lozinka_i_nepoznat_email_daju_istu_poruku(client):
    client.post("/api/auth/register", json=NOV)

    pogresna = _prijavi(client, lozinka="pogresna1")
    nepoznat = _prijavi(client, email="nema@primer.rs")

    assert pogresna.status_code == nepoznat.status_code == 401
    assert pogresna.json["greska"] == nepoznat.json["greska"]


def test_blokada_posle_tri_neuspesna_pokusaja(client, app):
    client.post("/api/auth/register", json=NOV)

    kodovi = [_prijavi(client, lozinka="pogresna1").status_code for _ in range(3)]
    ispravna = _prijavi(client)

    assert kodovi == [401, 401, 429]
    assert ispravna.status_code == 429
    assert 0 < ispravna.json["preostalo_sekundi"] <= 900
    assert 0 < app.extensions["redis"].ttl("login_block:mika@primer.rs") <= 900


def test_posle_isteka_blokade_prijava_radi(client, app):
    client.post("/api/auth/register", json=NOV)
    for _ in range(3):
        _prijavi(client, lozinka="pogresna1")

    app.extensions["redis"].delete("login_block:mika@primer.rs")

    assert _prijavi(client).status_code == 200


def test_blokada_vazi_samo_za_taj_email(client, napravi_korisnika):
    drugi = napravi_korisnika()
    for _ in range(3):
        _prijavi(client, email="neko@primer.rs", lozinka="pogresna1")

    assert _prijavi(client, email=drugi.email).status_code == 200


def test_uspesna_prijava_ponistava_brojac(client):
    client.post("/api/auth/register", json=NOV)
    _prijavi(client, lozinka="pogresna1")
    _prijavi(client, lozinka="pogresna1")
    _prijavi(client)

    assert _prijavi(client, lozinka="pogresna1").json["preostalo_pokusaja"] == 2


def test_odjava_stavlja_token_na_crnu_listu(client, app):
    client.post("/api/auth/register", json=NOV)
    token = _prijavi(client).json["token"]

    assert client.post("/api/auth/logout", headers=_zaglavlje(token)).status_code == 204

    assert client.get("/api/users/me", headers=_zaglavlje(token)).status_code == 401
    kljuc = app.extensions["redis"].keys("blacklist:*")[0]
    assert 0 < app.extensions["redis"].ttl(kljuc) <= 2 * 60 * 60 + 1


def test_odjava_ne_gasi_druge_prijave(client):
    client.post("/api/auth/register", json=NOV)
    prvi, drugi = _prijavi(client).json["token"], _prijavi(client).json["token"]

    client.post("/api/auth/logout", headers=_zaglavlje(prvi))

    assert client.get("/api/users/me", headers=_zaglavlje(drugi)).status_code == 200


def test_neispravan_i_istekao_token(client, napravi_korisnika):
    korisnik = napravi_korisnika()
    istekao = create_access_token(str(korisnik.id), expires_delta=timedelta(seconds=-1))

    for zaglavlja in ({}, _zaglavlje("nije.pravi.token"), _zaglavlje(istekao)):
        assert client.get("/api/users/me", headers=zaglavlja).status_code == 401


def test_token_obrisanog_korisnika_ne_vazi(client, napravi_korisnika):
    korisnik = napravi_korisnika()
    token = _prijavi(client, email=korisnik.email).json["token"]
    db.session.delete(korisnik)
    db.session.commit()

    assert client.get("/api/users/me", headers=_zaglavlje(token)).status_code == 401


def test_uloga_se_cita_iz_baze_a_ne_iz_tokena(client, napravi_korisnika):
    korisnik = napravi_korisnika(uloga="admin")
    token = _prijavi(client, email=korisnik.email).json["token"]
    assert client.get("/api/admin/users", headers=_zaglavlje(token)).status_code == 200

    korisnik.uloga = "ribolovac"
    db.session.commit()

    assert client.get("/api/admin/users", headers=_zaglavlje(token)).status_code == 403


def test_websocket_token(client, napravi_korisnika):
    admin, ribolovac = napravi_korisnika(uloga="admin").email, napravi_korisnika().email
    token = _prijavi(client, email=admin).json["token"]

    assert je_admin_token(token) is True
    assert je_admin_token(_prijavi(client, email=ribolovac).json["token"]) is False
    assert je_admin_token("los-token") is False

    client.post("/api/auth/logout", headers=_zaglavlje(token))
    assert je_admin_token(token) is False


def test_role_required_prima_vise_uloga(app, prijava, napravi_korisnika):
    ruta = auth_veza.role_required("autor", "admin")(lambda: "ok")

    for uloga, ocekivano in [("autor", True), ("admin", True), ("ribolovac", False)]:
        prijava(napravi_korisnika(uloga=uloga))
        assert (ruta() == "ok") is ocekivano


def test_cors_pusta_samo_klijenta(client):
    def dozvoljen(origin):
        odgovor = client.get("/api/health", headers={"Origin": origin})
        return odgovor.headers.get("Access-Control-Allow-Origin")

    assert dozvoljen("http://localhost:5173") == "http://localhost:5173"
    assert dozvoljen("http://zlonameran.rs") is None


def test_kad_redis_ne_radi_vraca_503(client, app, monkeypatch):
    def pukni(*args, **kwargs):
        raise RedisConnectionError("nema veze")

    monkeypatch.setattr(app.extensions["redis"], "ttl", pukni)

    odgovor = _prijavi(client)

    assert odgovor.status_code == 503
    assert "greska" in odgovor.json

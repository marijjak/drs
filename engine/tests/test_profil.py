import io
import os

import pytest
from marshmallow import ValidationError

from schemas.profil import ProfilSchema

ISPRAVAN_PROFIL = {
    "ime": "Marko", "prezime": "Marković", "email": "marko@primer.rs",
    "datum_rodjenja": "1990-01-31", "pol": "muski", "drzava": "Srbija",
    "ulica": "Dunavska", "broj": "5a",
}

PNG = b"\x89PNG\r\n\x1a\n" + b"\x00" * 20
JPG = b"\xff\xd8\xff\xe0" + b"\x00" * 20


def test_get_me_vraca_profil_bez_lozinke(client, prijava, napravi_korisnika):
    korisnik = napravi_korisnika()
    prijava(korisnik)

    odgovor = client.get("/api/users/me")

    assert odgovor.status_code == 200
    assert odgovor.json["email"] == korisnik.email
    assert "lozinka" not in odgovor.json


def test_neprijavljen_dobija_401(client, prijava):
    prijava(None)
    assert client.get("/api/users/me").status_code == 401


def test_izmena_profila(client, prijava, napravi_korisnika):
    prijava(napravi_korisnika())

    odgovor = client.put("/api/users/me", json=ISPRAVAN_PROFIL)

    assert odgovor.status_code == 200
    assert odgovor.json["ime"] == "Marko"
    assert odgovor.json["datum_rodjenja"] == "1990-01-31"


def test_izmena_profila_uklanja_razmake_sa_krajeva(client, prijava, napravi_korisnika):
    prijava(napravi_korisnika())
    sa_razmacima = {**ISPRAVAN_PROFIL, "ime": "  Ana ", "email": " ana@primer.rs ", "ulica": " Bulevar  kralja Petra "}

    odgovor = client.put("/api/users/me", json=sa_razmacima)

    assert odgovor.status_code == 200
    assert odgovor.json["ime"] == "Ana"
    assert odgovor.json["email"] == "ana@primer.rs"
    assert odgovor.json["ulica"] == "Bulevar  kralja Petra"


@pytest.mark.parametrize("izmena", [
    {"email": "nije-email"},
    {"ime": ""},
    {"ime": "   "},
    {"pol": "nesto"},
    {"datum_rodjenja": "2999-01-01"},
    {"datum_rodjenja": "nije-datum"},
    {"broj": ""},
    {"drzava": "   "},
    {"ulica": "x" * 101},
])
def test_izmena_profila_sa_neispravnim_podacima_vraca_400(client, prijava, napravi_korisnika, izmena):
    prijava(napravi_korisnika())

    odgovor = client.put("/api/users/me", json={**ISPRAVAN_PROFIL, **izmena})

    assert odgovor.status_code == 400
    assert list(izmena)[0] in odgovor.json["greske"]


def test_izmena_profila_bez_obaveznog_polja(client, prijava, napravi_korisnika):
    prijava(napravi_korisnika())
    bez_prezimena = {k: v for k, v in ISPRAVAN_PROFIL.items() if k != "prezime"}

    odgovor = client.put("/api/users/me", json=bez_prezimena)

    assert odgovor.status_code == 400
    assert "prezime" in odgovor.json["greske"]


@pytest.mark.parametrize("email", ["zauzet@primer.rs", "Zauzet@Primer.rs"])
def test_email_mora_ostati_jedinstven(client, prijava, napravi_korisnika, email):
    napravi_korisnika(email="zauzet@primer.rs")
    prijava(napravi_korisnika(ime="Stari"))

    odgovor = client.put("/api/users/me", json={**ISPRAVAN_PROFIL, "email": email})

    assert odgovor.status_code == 409
    assert "email" in odgovor.json["greske"]
    assert client.get("/api/users/me").json["ime"] == "Stari"


def test_svoj_email_moze_da_ostane_isti(client, prijava, napravi_korisnika):
    korisnik = napravi_korisnika(email="moj@primer.rs")
    prijava(korisnik)

    odgovor = client.put("/api/users/me", json={**ISPRAVAN_PROFIL, "email": "moj@primer.rs"})

    assert odgovor.status_code == 200


def test_izmena_sa_poljima_iz_get_me(client, prijava, napravi_korisnika):
    # Isto što radi stranica "Moj profil": učita profil, pa pošalje samo polja za izmenu.
    prijava(napravi_korisnika())
    profil = client.get("/api/users/me").json
    forma = {polje: profil[polje] for polje in ISPRAVAN_PROFIL}

    odgovor = client.put("/api/users/me", json={**forma, "ime": "Marko"})

    assert odgovor.status_code == 200
    assert odgovor.json == {**profil, "ime": "Marko"}


def test_ceo_profil_iz_get_me_vraca_400(client, prijava, napravi_korisnika):
    # id, uloga i slika ne smeju da se menjaju preko ove rute
    prijava(napravi_korisnika())
    profil = client.get("/api/users/me").json

    odgovor = client.put("/api/users/me", json=profil)

    assert odgovor.status_code == 400
    assert set(odgovor.json["greske"]) == {"id", "uloga", "slika"}


def test_schema_odbacuje_nepoznata_polja():
    # npr. korisnik ne sme sam sebi da promeni ulogu
    with pytest.raises(ValidationError):
        ProfilSchema().load({**ISPRAVAN_PROFIL, "uloga": "admin"})


@pytest.mark.parametrize("ime, sadrzaj", [("slika.png", PNG), ("slika.JPG", JPG), ("slika.jpeg", JPG)])
def test_upload_slike(client, prijava, napravi_korisnika, app, ime, sadrzaj):
    prijava(napravi_korisnika())

    odgovor = client.post(
        "/api/users/me/image", data={"slika": (io.BytesIO(sadrzaj), ime)},
        content_type="multipart/form-data",
    )

    assert odgovor.status_code == 200
    assert os.path.exists(os.path.join(app.config["UPLOAD_FOLDER"], odgovor.json["slika"]))


@pytest.mark.parametrize("ime, sadrzaj", [
    ("slika.gif", b"GIF89a"),
    ("slika.png", JPG),          # ekstenzija ne odgovara sadržaju
    ("skripta.png", b"<script>"),
    ("slika.png", b""),
    ("bez_ekstenzije", PNG),
])
def test_upload_neispravne_slike_vraca_400(client, prijava, napravi_korisnika, ime, sadrzaj):
    prijava(napravi_korisnika())

    odgovor = client.post(
        "/api/users/me/image", data={"slika": (io.BytesIO(sadrzaj), ime)},
        content_type="multipart/form-data",
    )

    assert odgovor.status_code == 400


def test_nova_slika_brise_staru(client, prijava, napravi_korisnika, app):
    prijava(napravi_korisnika())

    def posalji(sadrzaj):
        return client.post("/api/users/me/image", data={"slika": (io.BytesIO(sadrzaj), "slika.png")})

    prva = posalji(PNG).json["slika"]
    assert "slika" in posalji(b"nije slika").json["greske"]
    assert os.listdir(app.config["UPLOAD_FOLDER"]) == [prva]

    druga = posalji(PNG).json["slika"]
    assert os.listdir(app.config["UPLOAD_FOLDER"]) == [druga]


def test_prevelika_slika_vraca_400(client, prijava, napravi_korisnika):
    prijava(napravi_korisnika())
    velika = PNG + b"\x00" * (2 * 1024 * 1024)

    odgovor = client.post(
        "/api/users/me/image", data={"slika": (io.BytesIO(velika), "velika.png")},
        content_type="multipart/form-data",
    )

    assert odgovor.status_code == 400

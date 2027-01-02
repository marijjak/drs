import json
from datetime import date
from io import BytesIO
from unittest.mock import Mock

import pytest

from extensions import db
from models.catch import Catch
from models.comment import Comment
from models.location import Location
from models.rating import Rating


@pytest.fixture
def mesto(napravi_korisnika):
    autor = napravi_korisnika("autor")
    lokacija = Location(autor=autor, naziv="Tisa", latitude=45, longitude=20, tip_vode="reka",
                        ciljne_ribe=["som"], sezona="leto", doba_dana="jutro", trajanje_izleta="3 h",
                        tezina="srednji", broj_ribolovaca=2, oprema_mamci="crvi", tehnika="plovak")
    db.session.add(lokacija)
    db.session.commit()
    return lokacija


@pytest.fixture
def mejl(monkeypatch):
    posalji = Mock()
    monkeypatch.setattr("routes.comments.send_email", posalji)
    return posalji


PODACI = {"naslov": "Mamac", "tekst": "  Koristim kukuruz.  "}


def test_komentar(client, mesto, napravi_korisnika, prijava, mejl):
    url = f"/api/locations/{mesto.id}/comments"
    assert client.post(url, json=PODACI).status_code == 401
    osoba = napravi_korisnika(ime="Ana")
    prijava(osoba)
    for los in ({"tekst": " "}, {"naslov": ""}, {"user_id": 7}):
        assert client.post(url, json={**PODACI, **los}).status_code == 400
    mejl.assert_not_called()
    odgovor = client.post(url, json=PODACI)
    assert odgovor.status_code == 201
    assert odgovor.json["user_id"] == osoba.id
    assert odgovor.json["tekst"] == "Koristim kukuruz."
    mejl.assert_called_once()
    primalac, naslov, telo = mejl.call_args.args
    assert primalac == mesto.autor.email and "Tisa" in naslov
    assert "Ana" in telo and odgovor.json["tekst"] in telo
    prijava(None)
    assert client.get(url).json["komentari"] == [odgovor.json]
    assert client.get("/api/locations/999/comments").status_code == 404


def test_slika_komentara(client, mesto, prijava, mejl):
    url = f"/api/locations/{mesto.id}"
    prijava(mesto.autor)

    def posalji(slika):
        return client.post(url + "/comments", data={
            "podaci": json.dumps(PODACI), "slika": (BytesIO(slika), "riba.jpg")})

    assert posalji(b"x").status_code == 400
    slika = posalji(b"\xff\xd8\xffabc").json["slika"]
    assert client.get("/uploads/" + slika).status_code == 200
    assert client.delete(url).status_code == 204
    assert Comment.query.count() == 0
    assert client.get("/uploads/" + slika).status_code == 404


def test_profil_autora(client, mesto, napravi_korisnika):
    url = f"/api/authors/{mesto.autor_id}"
    assert client.get(url).json["najveci_ulov"] is None
    drugi = napravi_korisnika()
    assert client.get(f"/api/authors/{drugi.id}").status_code == 404
    db.session.add(Rating(user_id=drugi.id, location_id=mesto.id, ocena=4))
    for korisnik, tezina in [(mesto.autor_id, 2), (mesto.autor_id, 4), (drugi.id, 8)]:
        db.session.add(Catch(user_id=korisnik, location_id=mesto.id, vrsta="som",
                             tezina_kg=tezina, duzina_cm=60, datum=date.today()))
    db.session.commit()
    profil = client.get(url).json
    assert profil["broj_lokacija"] == 1 and profil["lokacije"][0]["naziv"] == "Tisa"
    assert profil["prosecna_ocena"] == 4
    assert profil["najveci_ulov"]["tezina_kg"] == 4
    assert not {"email", "ulica", "lozinka_hash", "datum_rodjenja"} & profil.keys()

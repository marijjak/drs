import pytest
from sqlalchemy.exc import IntegrityError

import routes.favorites
import routes.ratings
from extensions import db
from models.favorite import Favorite
from models.location import Location
from models.rating import Rating

URL = "/api/locations"
OMILJENE = "/api/users/me/favorites"


@pytest.fixture
def autor(napravi_korisnika):
    return napravi_korisnika("autor")


@pytest.fixture
def napravi_lokaciju(autor):
    def napravi(naziv="Dunav"):
        lokacija = Location(
            autor_id=autor.id, naziv=naziv, latitude=45.25, longitude=19.84, tip_vode="reka",
            ciljne_ribe=["som"], sezona="leto", doba_dana="jutro", trajanje_izleta="3 sata",
            tezina="srednji", broj_ribolovaca=2, oprema_mamci="kukuruz", tehnika="plovak",
        )
        db.session.add(lokacija)
        db.session.commit()
        return lokacija

    return napravi


@pytest.fixture
def url(napravi_lokaciju):
    return f"{URL}/{napravi_lokaciju().id}"


@pytest.fixture
def ribolovac(prijava, napravi_korisnika):
    korisnik = napravi_korisnika()
    prijava(korisnik)
    return korisnik


@pytest.mark.parametrize("telo", [
    {"ocena": 6}, {"ocena": 0}, {"ocena": 3.5}, {"ocena": "4"}, {"ocena": None}, {}, [5], None,
])
def test_neispravna_ocena_vraca_400(client, url, ribolovac, telo):
    odgovor = client.post(url + "/rating", json=telo)
    assert odgovor.status_code == 400
    assert odgovor.json["greska"]
    assert Rating.query.count() == 0


def test_ponovna_ocena_menja_staru(client, url, ribolovac):
    assert client.post(url + "/rating", json={"ocena": 2}).status_code == 200
    odgovor = client.post(url + "/rating", json={"ocena": 5})
    assert odgovor.json == {"moja_ocena": 5, "prosecna_ocena": 5.0, "broj_ocena": 1}
    assert [o.ocena for o in Rating.query] == [5]


def test_prosek_u_listi_i_detalju(client, url, prijava, napravi_korisnika):
    for ocena in (5, 4, 4):
        prijava(napravi_korisnika())
        assert client.post(url + "/rating", json={"ocena": ocena}).status_code == 200

    detalj = client.get(url).json
    assert (detalj["prosecna_ocena"], detalj["broj_ocena"], detalj["moja_ocena"]) == (4.33, 3, 4)

    prijava(None)
    u_listi = client.get(URL).json["lokacije"][0]
    assert (u_listi["prosecna_ocena"], u_listi["broj_ocena"]) == (4.33, 3)
    assert client.get(url).json["moja_ocena"] is None


def test_lokacija_bez_ocena(client, url):
    detalj = client.get(url).json
    assert (detalj["prosecna_ocena"], detalj["broj_ocena"]) == (None, 0)
    assert (detalj["broj_omiljenih"], detalj["omiljena"]) == (0, False)


def test_autor_ne_ocenjuje_svoju_lokaciju(client, url, prijava, autor, napravi_korisnika):
    prijava(autor)
    assert client.post(url + "/rating", json={"ocena": 5}).status_code == 403
    assert Rating.query.count() == 0
    # Drugi autor sme da je oceni.
    prijava(napravi_korisnika("autor"))
    assert client.post(url + "/rating", json={"ocena": 5}).status_code == 200


def test_dodavanje_i_uklanjanje_iz_omiljenih(client, url, ribolovac):
    for _ in range(2):
        odgovor = client.post(url + "/favorite")
        assert odgovor.status_code == 200
        assert odgovor.json == {"omiljena": True, "broj_omiljenih": 1}
    detalj = client.get(url).json
    assert (detalj["omiljena"], detalj["broj_omiljenih"]) == (True, 1)

    for _ in range(2):
        odgovor = client.delete(url + "/favorite")
        assert odgovor.status_code == 200
        assert odgovor.json == {"omiljena": False, "broj_omiljenih": 0}


def test_moje_omiljene_vraca_samo_moje(client, ribolovac, prijava, napravi_korisnika, napravi_lokaciju):
    prva, druga = napravi_lokaciju("Dunav"), napravi_lokaciju("Tisa")
    client.post(f"{URL}/{prva.id}/favorite")
    client.post(f"{URL}/{druga.id}/favorite")
    client.post(f"{URL}/{druga.id}/rating", json={"ocena": 4})

    lokacije = client.get(OMILJENE).json["lokacije"]
    assert [l["naziv"] for l in lokacije] == ["Tisa", "Dunav"]
    assert lokacije[0]["prosecna_ocena"] == 4.0
    assert lokacije[0]["autor"] == "Pera Perić"

    prijava(napravi_korisnika())
    assert client.get(OMILJENE).json["lokacije"] == []


def test_neprijavljen_dobija_401(client, url, prijava):
    prijava(None)
    assert client.post(url + "/rating", json={"ocena": 5}).status_code == 401
    assert client.post(url + "/favorite").status_code == 401
    assert client.delete(url + "/favorite").status_code == 401
    assert client.get(OMILJENE).status_code == 401


def test_nepostojeca_lokacija_vraca_404(client, ribolovac):
    assert client.post(URL + "/999/rating", json={"ocena": 5}).status_code == 404
    assert client.post(URL + "/999/favorite").status_code == 404
    assert client.delete(URL + "/999/favorite").status_code == 404


def test_promene_pozivaju_invalidaciju_kesa(client, url, ribolovac, monkeypatch):
    pozivi = []
    monkeypatch.setattr(routes.ratings, "invalidate_location_caches", lambda: pozivi.append("ocena"))
    monkeypatch.setattr(routes.favorites, "invalidate_location_caches", lambda: pozivi.append("omiljene"))

    client.post(url + "/rating", json={"ocena": 6})
    assert pozivi == []
    client.post(url + "/rating", json={"ocena": 5})
    client.post(url + "/favorite")
    client.delete(url + "/favorite")
    assert pozivi == ["ocena", "omiljene", "omiljene"]


@pytest.mark.parametrize("model, polja", [(Rating, {"ocena": 3}), (Favorite, {})])
def test_baza_ne_dozvoljava_duplikat(url, ribolovac, model, polja):
    location_id = Location.query.one().id
    for _ in range(2):
        db.session.add(model(user_id=ribolovac.id, location_id=location_id, **polja))
    with pytest.raises(IntegrityError):
        db.session.commit()
    db.session.rollback()


def test_brisanje_lokacije_brise_ocene_i_omiljene(client, url, ribolovac, prijava, autor):
    client.post(url + "/rating", json={"ocena": 5})
    client.post(url + "/favorite")
    prijava(autor)
    client.post(url + "/favorite")
    assert client.delete(url).status_code == 204
    assert (Rating.query.count(), Favorite.query.count()) == (0, 0)


def test_brisanje_korisnika_brise_njegove_ocene_i_omiljene(client, url, ribolovac, prijava, napravi_korisnika):
    client.post(url + "/rating", json={"ocena": 5})
    client.post(url + "/favorite")
    prijava(napravi_korisnika("admin"))
    assert client.delete(f"/api/admin/users/{ribolovac.id}").status_code == 204
    detalj = client.get(url).json
    assert (detalj["prosecna_ocena"], detalj["broj_omiljenih"]) == (None, 0)


def test_ocene_i_omiljene_osvezavaju_obe_liste(client, url, ribolovac):
    from extensions import uzmi_redis

    redis = uzmi_redis()

    def liste():
        lokacije = client.get(URL + "/popular").json["lokacije"]
        autori = client.get("/api/authors/top").json["autori"]
        for kljuc in ("popular_locations", "top_authors"):
            assert 598 <= redis.ttl(kljuc) <= 600
        return lokacije, autori

    assert liste() == ([], [])
    for ocena in (3, 5):
        assert client.post(url + "/rating", json={"ocena": ocena}).status_code == 200
        assert redis.exists("popular_locations", "top_authors") == 0
        lokacije, autori = liste()
        assert lokacije[0]["prosecna_ocena"] == autori[0]["prosecna_ocena"] == ocena
        assert lokacije[0]["autor_id"] == autori[0]["id"]
        assert lokacije[0]["broj_ocena"] == 1
    for metoda, broj in [(client.post, 1), (client.delete, 0)]:
        assert metoda(url + "/favorite").status_code == 200
        assert redis.exists("popular_locations", "top_authors") == 0
        assert liste()[0][0]["broj_omiljenih"] == broj


def test_poredak_popularnih(client, napravi_lokaciju, napravi_korisnika):
    prva = napravi_lokaciju("Tisa")
    druga = napravi_lokaciju("Dunav")
    treca = napravi_lokaciju("Sava")
    for _ in range(2):
        korisnik = napravi_korisnika()
        for lokacija in (prva, druga):
            db.session.add(Rating(user_id=korisnik.id, location_id=lokacija.id, ocena=4))
        for lokacija in (druga, treca):
            db.session.add(Favorite(user_id=korisnik.id, location_id=lokacija.id))
        db.session.commit()
    lista = client.get(URL + "/popular").json["lokacije"]
    assert [l["naziv"] for l in lista] == ["Dunav", "Tisa", "Sava"]
    assert lista[0]["broj_ocena"] == lista[0]["broj_omiljenih"] == 2
    assert lista[2]["prosecna_ocena"] is None

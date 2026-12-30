# Podaci o lokaciji koji se šalju klijentu (Gordana).

from models.favorite import Favorite
from models.follow import Follow
from models.rating import Rating
from services.catches import rekordni_ulov
from services.dnevnik import ulovi_od_najnovijeg
from services.ocenjivanje import zbir_ocena
from services.veze import postoji_veza


def sa_autorom(lokacija):
    return {
        **lokacija.to_dict(),
        "autor": f"{lokacija.autor.ime} {lokacija.autor.prezime}",
        **zbir_ocena(lokacija.ocene),
    }


def podaci_za_korisnika(korisnik, location_id):
    """Šta je korisnik uradio sa lokacijom. Neprijavljen korisnik (None) nema ništa od toga."""
    if korisnik is None:
        return {"moja_ocena": None, "omiljena": False, "prati": False}
    moja = Rating.query.filter_by(user_id=korisnik.id, location_id=location_id).first()
    return {
        "moja_ocena": moja.ocena if moja else None,
        "omiljena": postoji_veza(Favorite, korisnik.id, location_id),
        "prati": postoji_veza(Follow, korisnik.id, location_id),
    }


def dnevnik_lokacije(location_id):
    """Ulovi na lokaciji i najteži među njima."""
    ulovi = ulovi_od_najnovijeg(location_id=location_id)
    rekord = rekordni_ulov(ulovi)
    return {
        "ulovi": [u.to_dict() for u in ulovi],
        "rekordni_ulov": rekord.to_dict() if rekord else None,
    }


def detalji_lokacije(lokacija, korisnik):
    """Sve što prikazuje stranica jedne lokacije."""
    return {
        **sa_autorom(lokacija),
        "broj_omiljenih": Favorite.query.filter_by(location_id=lokacija.id).count(),
        **podaci_za_korisnika(korisnik, lokacija.id),
        **dnevnik_lokacije(lokacija.id),
    }

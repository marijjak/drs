from functools import wraps

from flask import Blueprint, current_app, request
from marshmallow import ValidationError
from sqlalchemy.orm import joinedload, selectinload

import auth_veza
from extensions import db
from models.catch import Catch
from models.favorite import Favorite
from models.follow import Follow
from models.location import Location
from models.rating import Rating
from schemas.location import LocationSchema
from services.cache import invalidate_location_caches
from services.catches import rekordni_ulov
from services.forma import procitaj_podatke, ucitaj_sliku
from services.ratings import prosecna_ocena
from services.slike import obrisi_slike

locations_bp = Blueprint("locations", __name__, url_prefix="/api/locations")
sema = LocationSchema()
BEZ_SLIKE = "Izaberite sliku lokacije."


def vlasnik(f):
    @auth_veza.role_required("autor")
    @wraps(f)
    def proveri(id):
        lokacija = db.session.get(Location, id)
        if not lokacija:
            return {"greska": "Lokacija ne postoji."}, 404
        if lokacija.autor_id != auth_veza.trenutni_korisnik().id:
            return {"greska": "Možete menjati samo svoje lokacije."}, 403
        return f(lokacija)

    return proveri


@locations_bp.errorhandler(ValidationError)
def neispravno(e):
    return {"greska": "Proverite označena polja.", "greske": e.messages}, 400


def sacuvaj(stare_slike=()):
    db.session.commit()
    invalidate_location_caches()
    obrisi_slike(stare_slike, current_app.config["UPLOAD_FOLDER"])


def sa_autorom(lokacija):
    ocene = [o.ocena for o in lokacija.ocene]
    return {
        **lokacija.to_dict(),
        "autor": f"{lokacija.autor.ime} {lokacija.autor.prezime}",
        "prosecna_ocena": prosecna_ocena(ocene),
        "broj_ocena": len(ocene),
    }


@locations_bp.get("")
def sve():
    upit = Location.query.options(joinedload(Location.autor), selectinload(Location.ocene)).order_by(Location.naziv)
    return {"lokacije": [sa_autorom(l) for l in upit]}


@locations_bp.get("/<int:id>")
def jedna(id):
    lokacija = db.session.get(Location, id)
    if not lokacija:
        return {"greska": "Lokacija ne postoji."}, 404
    podaci = sa_autorom(lokacija)
    podaci["broj_omiljenih"] = Favorite.query.filter_by(location_id=id).count()
    # Stranica je javna, pa neprijavljen korisnik nema svoju ocenu, omiljene ni praćenje.
    korisnik = auth_veza.trenutni_korisnik()
    moja = korisnik and Rating.query.filter_by(user_id=korisnik.id, location_id=id).first()
    omiljena = korisnik and Favorite.query.filter_by(user_id=korisnik.id, location_id=id).first()
    pracenje = korisnik and Follow.query.filter_by(user_id=korisnik.id, location_id=id).first()
    podaci["moja_ocena"] = moja.ocena if moja else None
    podaci["omiljena"] = bool(omiljena)
    podaci["prati"] = bool(pracenje)
    ulovi = (
        Catch.query.filter_by(location_id=id)
        .options(joinedload(Catch.korisnik), joinedload(Catch.lokacija))
        .order_by(Catch.datum.desc(), Catch.id.desc())
        .all()
    )
    rekord = rekordni_ulov(ulovi)
    podaci["ulovi"] = [u.to_dict() for u in ulovi]
    podaci["rekordni_ulov"] = rekord.to_dict() if rekord else None
    return podaci


@locations_bp.get("/mine")
@auth_veza.role_required("autor")
def moje():
    upit = Location.query.filter_by(autor_id=auth_veza.trenutni_korisnik().id)
    return {"lokacije": [l.to_dict() for l in upit.order_by(Location.id.desc())]}


@locations_bp.post("")
@auth_veza.role_required("autor")
def dodaj():
    podaci = sema.load(procitaj_podatke())
    lokacija = Location(autor_id=auth_veza.trenutni_korisnik().id, **podaci)
    lokacija.slika = ucitaj_sliku(BEZ_SLIKE)
    db.session.add(lokacija)
    sacuvaj()
    return lokacija.to_dict(), 201


@locations_bp.put("/<int:id>")
@vlasnik
def izmeni(lokacija):
    podaci = sema.load(procitaj_podatke())
    stare_slike = []
    if "slika" in request.files or not lokacija.slika:
        stare_slike = [lokacija.slika]
        lokacija.slika = ucitaj_sliku(BEZ_SLIKE)
    for ime, vrednost in podaci.items():
        setattr(lokacija, ime, vrednost)
    sacuvaj(stare_slike)
    return lokacija.to_dict()


@locations_bp.delete("/<int:id>")
@vlasnik
def obrisi(lokacija):
    # Sa lokacijom se brišu i njeni ulovi, pa i njihove slike.
    slike = [lokacija.slika] + [u.slika for u in lokacija.ulovi]
    db.session.delete(lokacija)
    sacuvaj(slike)
    return "", 204


@locations_bp.post("/<int:id>/image")
@vlasnik
def slika(lokacija):
    stara = lokacija.slika
    lokacija.slika = ucitaj_sliku(BEZ_SLIKE)
    sacuvaj([stara])
    return lokacija.to_dict()

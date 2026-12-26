import json
from functools import wraps

from flask import Blueprint, current_app, request
from marshmallow import ValidationError
from sqlalchemy.orm import joinedload, selectinload

import auth_veza
from extensions import db
from models.catch import Catch
from models.favorite import Favorite
from models.location import Location
from models.rating import Rating
from schemas.location import LocationSchema
from services.cache import invalidate_location_caches
from services.catches import rekordni_ulov
from services.ratings import prosecna_ocena
from services.slike import MAX_VELICINA_SLIKE, proveri_sliku, sacuvaj_sliku

locations_bp = Blueprint("locations", __name__, url_prefix="/api/locations")
sema = LocationSchema()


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


def sacuvaj():
    db.session.commit()
    invalidate_location_caches()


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
    # Stranica je javna, pa neprijavljen korisnik nema svoju ocenu ni omiljene.
    korisnik = auth_veza.trenutni_korisnik()
    moja = korisnik and Rating.query.filter_by(user_id=korisnik.id, location_id=id).first()
    omiljena = korisnik and Favorite.query.filter_by(user_id=korisnik.id, location_id=id).first()
    podaci["moja_ocena"] = moja.ocena if moja else None
    podaci["omiljena"] = bool(omiljena)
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


def ucitaj_sliku():
    fajl = request.files.get("slika")
    if not fajl:
        raise ValidationError({"slika": ["Izaberite sliku lokacije."]})
    sadrzaj = fajl.read(MAX_VELICINA_SLIKE + 1)
    try:
        tip = proveri_sliku(fajl.filename, sadrzaj)
    except ValueError as e:
        raise ValidationError({"slika": [str(e)]}) from e
    return sacuvaj_sliku(sadrzaj, tip, current_app.config["UPLOAD_FOLDER"])


def podaci_lokacije():
    if request.mimetype == "multipart/form-data":
        try:
            podaci = json.loads(request.form.get("podaci", ""))
        except ValueError as e:
            raise ValidationError({"_schema": ["Neispravni podaci lokacije."]}) from e
    else:
        podaci = request.get_json(silent=True)
    return sema.load(podaci)


@locations_bp.post("")
@auth_veza.role_required("autor")
def dodaj():
    podaci = podaci_lokacije()
    lokacija = Location(autor_id=auth_veza.trenutni_korisnik().id, **podaci)
    lokacija.slika = ucitaj_sliku()
    db.session.add(lokacija)
    sacuvaj()
    return lokacija.to_dict(), 201


@locations_bp.put("/<int:id>")
@vlasnik
def izmeni(lokacija):
    podaci = podaci_lokacije()
    if "slika" in request.files or not lokacija.slika:
        lokacija.slika = ucitaj_sliku()
    for ime, vrednost in podaci.items():
        setattr(lokacija, ime, vrednost)
    sacuvaj()
    return lokacija.to_dict()


@locations_bp.delete("/<int:id>")
@vlasnik
def obrisi(lokacija):
    db.session.delete(lokacija)
    sacuvaj()
    return "", 204


@locations_bp.post("/<int:id>/image")
@vlasnik
def slika(lokacija):
    lokacija.slika = ucitaj_sliku()
    sacuvaj()
    return lokacija.to_dict()

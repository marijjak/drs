# Dnevnik ulova (Gordana).

import json
from functools import wraps

from flask import Blueprint, current_app, request
from marshmallow import ValidationError
from sqlalchemy.orm import joinedload

import auth_veza
from extensions import db
from models.catch import Catch
from models.location import Location
from schemas.catch import CatchSchema
from services.slike import MAX_VELICINA_SLIKE, proveri_sliku, sacuvaj_sliku
from services.zahtevi_uloga import ULOGA_AUTOR, ULOGA_RIBOLOVAC

catches_bp = Blueprint("catches", __name__, url_prefix="/api")
sema = CatchSchema()


@catches_bp.errorhandler(ValidationError)
def neispravno(e):
    return {"greska": "Proverite označena polja.", "greske": e.messages}, 400


def moj_ulov(f):
    """Ruti prosleđuje ulov, ali samo ako pripada prijavljenom korisniku."""

    @auth_veza.login_required
    @wraps(f)
    def proveri(id):
        ulov = db.session.get(Catch, id)
        if ulov is None:
            return {"greska": "Ulov ne postoji."}, 404
        if ulov.user_id != auth_veza.trenutni_korisnik().id:
            return {"greska": "Možete menjati samo svoje ulove."}, 403
        return f(ulov)

    return proveri


def podaci_ulova():
    """Podaci stižu kao JSON, a kad ima i slike, kao forma sa JSON-om u polju "podaci"."""
    if request.mimetype == "multipart/form-data":
        try:
            podaci = json.loads(request.form.get("podaci", ""))
        except ValueError as e:
            raise ValidationError({"_schema": ["Neispravni podaci o ulovu."]}) from e
    else:
        podaci = request.get_json(silent=True)
    return sema.load({} if podaci is None else podaci)


def ucitaj_sliku():
    """Čuva poslatu sliku i vraća njeno ime, ili None ako slika nije poslata."""
    fajl = request.files.get("slika")
    if not fajl:
        return None
    sadrzaj = fajl.read(MAX_VELICINA_SLIKE + 1)
    try:
        tip = proveri_sliku(fajl.filename, sadrzaj)
    except ValueError as e:
        raise ValidationError({"slika": [str(e)]}) from e
    return sacuvaj_sliku(sadrzaj, tip, current_app.config["UPLOAD_FOLDER"])


@catches_bp.post("/locations/<int:id>/catches")
@auth_veza.role_required(ULOGA_RIBOLOVAC, ULOGA_AUTOR)
def dodaj(id):
    if db.session.get(Location, id) is None:
        return {"greska": "Lokacija ne postoji."}, 404
    ulov = Catch(user_id=auth_veza.trenutni_korisnik().id, location_id=id, **podaci_ulova())
    ulov.slika = ucitaj_sliku()
    db.session.add(ulov)
    db.session.commit()
    return ulov.to_dict(), 201


@catches_bp.put("/catches/<int:id>")
@moj_ulov
def izmeni(ulov):
    podaci = podaci_ulova()
    # Ako nova slika nije poslata, ostaje stara.
    ulov.slika = ucitaj_sliku() or ulov.slika
    for ime, vrednost in podaci.items():
        setattr(ulov, ime, vrednost)
    db.session.commit()
    return ulov.to_dict()


@catches_bp.delete("/catches/<int:id>")
@moj_ulov
def obrisi(ulov):
    db.session.delete(ulov)
    db.session.commit()
    return "", 204


@catches_bp.get("/users/me/catches")
@auth_veza.login_required
def moji_ulovi():
    """Ulovi prijavljenog korisnika, najnoviji su prvi."""
    upit = (
        Catch.query.filter_by(user_id=auth_veza.trenutni_korisnik().id)
        .options(joinedload(Catch.korisnik), joinedload(Catch.lokacija))
        .order_by(Catch.datum.desc(), Catch.id.desc())
    )
    return {"ulovi": [u.to_dict() for u in upit]}

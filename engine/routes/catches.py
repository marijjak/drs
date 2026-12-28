# Dnevnik ulova (Gordana).

from functools import wraps

from flask import Blueprint, current_app, request
from marshmallow import ValidationError
from sqlalchemy.orm import joinedload

import auth_veza
from extensions import db
from models.catch import Catch
from models.location import Location
from schemas.catch import CatchSchema
from services.forma import procitaj_podatke, ucitaj_sliku
from services.pracenje import javi_pratiocima
from services.slike import obrisi_slike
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


@catches_bp.post("/locations/<int:id>/catches")
@auth_veza.role_required(ULOGA_RIBOLOVAC, ULOGA_AUTOR)
def dodaj(id):
    if db.session.get(Location, id) is None:
        return {"greska": "Lokacija ne postoji."}, 404
    ulov = Catch(user_id=auth_veza.trenutni_korisnik().id, location_id=id, **sema.load(procitaj_podatke()))
    ulov.slika = ucitaj_sliku()
    db.session.add(ulov)
    db.session.commit()
    javi_pratiocima(ulov)
    return ulov.to_dict(), 201


@catches_bp.put("/catches/<int:id>")
@moj_ulov
def izmeni(ulov):
    podaci = sema.load(procitaj_podatke())
    stara = ulov.slika
    # Ako nova slika nije poslata, ostaje stara.
    ulov.slika = ucitaj_sliku() or stara
    for ime, vrednost in podaci.items():
        setattr(ulov, ime, vrednost)
    db.session.commit()
    if ulov.slika != stara:
        obrisi_slike([stara], current_app.config["UPLOAD_FOLDER"])
    return ulov.to_dict()


@catches_bp.delete("/catches/<int:id>")
@moj_ulov
def obrisi(ulov):
    slika = ulov.slika
    db.session.delete(ulov)
    db.session.commit()
    obrisi_slike([slika], current_app.config["UPLOAD_FOLDER"])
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

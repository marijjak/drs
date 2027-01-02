from flask import Blueprint, current_app
from marshmallow import Schema, ValidationError
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import joinedload

import auth_veza
from extensions import db
from models.comment import Comment
from models.location import Location
from schemas.location import tekst
from services.email import send_email
from services.forma import procitaj_podatke, ucitaj_sliku
from services.slike import obrisi_slike

comments_bp = Blueprint("comments", __name__, url_prefix="/api/locations")


class KomentarSchema(Schema):
    naslov = tekst(120)
    tekst = tekst(3000)


@comments_bp.get("/<int:id>/comments")
def komentari(id):
    if not db.session.get(Location, id):
        return {"greska": "Lokacija ne postoji."}, 404
    upit = (Comment.query.filter_by(location_id=id).options(joinedload(Comment.korisnik))
            .order_by(Comment.datum.desc(), Comment.id.desc()))
    return {"komentari": [k.to_dict() for k in upit]}


@comments_bp.post("/<int:id>/comments")
@auth_veza.role_required("autor", "ribolovac")
def dodaj_komentar(id):
    lokacija = db.session.get(Location, id)
    if not lokacija:
        return {"greska": "Lokacija ne postoji."}, 404
    try:
        podaci = KomentarSchema().load(procitaj_podatke())
        slika = ucitaj_sliku()
    except ValidationError as e:
        return {"greska": "Proverite podatke komentara.", "greske": e.messages}, 400

    korisnik = auth_veza.trenutni_korisnik()
    komentar = Comment(korisnik=korisnik, lokacija=lokacija, slika=slika, **podaci)
    db.session.add(komentar)
    try:
        db.session.commit()
    except SQLAlchemyError:
        db.session.rollback()
        obrisi_slike([slika], current_app.config["UPLOAD_FOLDER"])
        raise

    odgovor = komentar.to_dict()
    try:
        send_email(lokacija.autor.email, f"Novi komentar na lokaciji {lokacija.naziv}",
                   f"{odgovor['korisnik']} komentariše lokaciju {lokacija.naziv}.\n\n"
                   f"{komentar.naslov}\n{komentar.tekst}")
    except (OSError, RuntimeError):
        current_app.logger.exception("Nije pokrenuto slanje mejla za komentar %s", komentar.id)
    return odgovor, 201

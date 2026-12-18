# Ocenjivanje lokacija (Gordana).

from flask import Blueprint, request
from sqlalchemy.exc import IntegrityError

import auth_veza
from extensions import db
from models.location import Location
from models.rating import Rating
from services.cache import invalidate_location_caches
from services.ratings import prosecna_ocena, validiraj_ocenu

ratings_bp = Blueprint("ratings", __name__, url_prefix="/api/locations")


def upisi_ocenu(user_id, location_id, ocena):
    """Menja postojeću ocenu korisnika, a ako je nema, dodaje novu."""
    postojeca = Rating.query.filter_by(user_id=user_id, location_id=location_id).first()
    if postojeca:
        postojeca.ocena = ocena
    else:
        db.session.add(Rating(user_id=user_id, location_id=location_id, ocena=ocena))
    db.session.commit()


@ratings_bp.post("/<int:id>/rating")
@auth_veza.login_required
def oceni(id):
    user_id = auth_veza.trenutni_korisnik().id
    lokacija = db.session.get(Location, id)
    if lokacija is None:
        return {"greska": "Lokacija ne postoji."}, 404
    if lokacija.autor_id == user_id:
        return {"greska": "Ne možete oceniti svoju lokaciju."}, 403

    podaci = request.get_json(silent=True)
    try:
        ocena = validiraj_ocenu(podaci.get("ocena") if isinstance(podaci, dict) else None)
    except ValueError as e:
        return {"greska": str(e)}, 400

    try:
        upisi_ocenu(user_id, id, ocena)
    except IntegrityError:
        # Isti korisnik je istovremeno poslao dve ocene, pa je baza odbila drugi red.
        # Sada ocena već postoji i samo je menjamo.
        db.session.rollback()
        upisi_ocenu(user_id, id, ocena)
    invalidate_location_caches()

    ocene = [o.ocena for o in Rating.query.filter_by(location_id=id)]
    return {"moja_ocena": ocena, "prosecna_ocena": prosecna_ocena(ocene), "broj_ocena": len(ocene)}

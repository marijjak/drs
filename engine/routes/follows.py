# Praćenje lokacija (Gordana).

from flask import Blueprint
from sqlalchemy.exc import IntegrityError

import auth_veza
from extensions import db
from models.follow import Follow
from models.location import Location

follows_bp = Blueprint("follows", __name__, url_prefix="/api/locations")


@follows_bp.post("/<int:id>/follow")
@auth_veza.login_required
def prati(id):
    user_id = auth_veza.trenutni_korisnik().id
    if db.session.get(Location, id) is None:
        return {"greska": "Lokacija ne postoji."}, 404
    if Follow.query.filter_by(user_id=user_id, location_id=id).first() is None:
        db.session.add(Follow(user_id=user_id, location_id=id))
        try:
            db.session.commit()
        except IntegrityError:
            # Dupli klik: prvi zahtev je već upisao praćenje.
            db.session.rollback()
    return {"prati": True}


@follows_bp.delete("/<int:id>/follow")
@auth_veza.login_required
def prestani_da_pratis(id):
    if db.session.get(Location, id) is None:
        return {"greska": "Lokacija ne postoji."}, 404
    Follow.query.filter_by(user_id=auth_veza.trenutni_korisnik().id, location_id=id).delete()
    db.session.commit()
    return {"prati": False}

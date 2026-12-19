# Omiljene lokacije (Gordana).

from flask import Blueprint
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import joinedload, selectinload

import auth_veza
from extensions import db
from models.favorite import Favorite
from models.location import Location
from routes.locations import sa_autorom
from services.cache import invalidate_location_caches

favorites_bp = Blueprint("favorites", __name__, url_prefix="/api")


def stanje(location_id, omiljena):
    return {
        "omiljena": omiljena,
        "broj_omiljenih": Favorite.query.filter_by(location_id=location_id).count(),
    }


@favorites_bp.post("/locations/<int:id>/favorite")
@auth_veza.login_required
def dodaj_u_omiljene(id):
    user_id = auth_veza.trenutni_korisnik().id
    if db.session.get(Location, id) is None:
        return {"greska": "Lokacija ne postoji."}, 404
    if Favorite.query.filter_by(user_id=user_id, location_id=id).first() is None:
        db.session.add(Favorite(user_id=user_id, location_id=id))
        try:
            db.session.commit()
        except IntegrityError:
            # Dupli klik: prvi zahtev je već dodao lokaciju, pa nema šta da se menja.
            db.session.rollback()
        invalidate_location_caches()
    return stanje(id, True)


@favorites_bp.delete("/locations/<int:id>/favorite")
@auth_veza.login_required
def ukloni_iz_omiljenih(id):
    user_id = auth_veza.trenutni_korisnik().id
    if db.session.get(Location, id) is None:
        return {"greska": "Lokacija ne postoji."}, 404
    Favorite.query.filter_by(user_id=user_id, location_id=id).delete()
    db.session.commit()
    invalidate_location_caches()
    return stanje(id, False)


@favorites_bp.get("/users/me/favorites")
@auth_veza.login_required
def moje_omiljene():
    """Omiljene lokacije prijavljenog korisnika, poslednja dodata je prva."""
    upit = (
        Location.query.join(Favorite, Favorite.location_id == Location.id)
        .filter(Favorite.user_id == auth_veza.trenutni_korisnik().id)
        .options(joinedload(Location.autor), selectinload(Location.ocene))
        .order_by(Favorite.id.desc())
    )
    return {"lokacije": [sa_autorom(l) for l in upit]}

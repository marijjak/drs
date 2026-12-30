# Omiljene lokacije (Gordana).

from flask import Blueprint
from sqlalchemy.orm import joinedload, selectinload

import auth_veza
from models.favorite import Favorite
from models.location import Location
from routes.provere import postojeca_lokacija
from services.cache import invalidate_location_caches
from services.lokacije import sa_autorom
from services.veze import dodaj_vezu, ukloni_vezu

favorites_bp = Blueprint("favorites", __name__, url_prefix="/api")


def stanje(location_id, omiljena):
    return {
        "omiljena": omiljena,
        "broj_omiljenih": Favorite.query.filter_by(location_id=location_id).count(),
    }


@favorites_bp.post("/locations/<int:id>/favorite")
@auth_veza.login_required
@postojeca_lokacija
def dodaj_u_omiljene(lokacija):
    location_id = lokacija.id
    if dodaj_vezu(Favorite, auth_veza.trenutni_korisnik().id, location_id):
        invalidate_location_caches()
    return stanje(location_id, True)


@favorites_bp.delete("/locations/<int:id>/favorite")
@auth_veza.login_required
@postojeca_lokacija
def ukloni_iz_omiljenih(lokacija):
    location_id = lokacija.id
    ukloni_vezu(Favorite, auth_veza.trenutni_korisnik().id, location_id)
    invalidate_location_caches()
    return stanje(location_id, False)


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

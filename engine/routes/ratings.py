# Ocenjivanje lokacija (Gordana).

from flask import Blueprint, request

import auth_veza
from models.rating import Rating
from routes.provere import postojeca_lokacija
from services.cache import invalidate_location_caches
from services.ocenjivanje import upisi_ocenu, zbir_ocena
from services.ratings import validiraj_ocenu

ratings_bp = Blueprint("ratings", __name__, url_prefix="/api/locations")


@ratings_bp.post("/<int:id>/rating")
@auth_veza.login_required
@postojeca_lokacija
def oceni(lokacija):
    user_id, location_id = auth_veza.trenutni_korisnik().id, lokacija.id
    if lokacija.autor_id == user_id:
        return {"greska": "Ne možete oceniti svoju lokaciju."}, 403

    podaci = request.get_json(silent=True)
    try:
        ocena = validiraj_ocenu(podaci.get("ocena") if isinstance(podaci, dict) else None)
    except ValueError as e:
        return {"greska": str(e)}, 400

    upisi_ocenu(user_id, location_id, ocena)
    invalidate_location_caches()
    return {"moja_ocena": ocena, **zbir_ocena(Rating.query.filter_by(location_id=location_id))}

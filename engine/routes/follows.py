# Praćenje lokacija (Gordana).

from flask import Blueprint

import auth_veza
from models.follow import Follow
from routes.provere import postojeca_lokacija
from services.veze import dodaj_vezu, ukloni_vezu

follows_bp = Blueprint("follows", __name__, url_prefix="/api/locations")


@follows_bp.post("/<int:id>/follow")
@auth_veza.login_required
@postojeca_lokacija
def prati(lokacija):
    dodaj_vezu(Follow, auth_veza.trenutni_korisnik().id, lokacija.id)
    return {"prati": True}


@follows_bp.delete("/<int:id>/follow")
@auth_veza.login_required
@postojeca_lokacija
def prestani_da_pratis(lokacija):
    ukloni_vezu(Follow, auth_veza.trenutni_korisnik().id, lokacija.id)
    return {"prati": False}

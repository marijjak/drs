# Prognoza i ocena povoljnosti dana za ribolov (Gordana).

from flask import Blueprint

from extensions import db, uzmi_redis
from models.location import Location
from services.scoring import pokreni_ocenjivanje, poslednji_pokusaj_nije_uspeo
from services.weather import poslednja_prognoza, prekidac_otvoren, sveza_prognoza

forecast_bp = Blueprint("forecast", __name__, url_prefix="/api/locations")


@forecast_bp.get("/<int:id>/forecast")
def prognoza(id):
    """Vraća prognozu iz keša, ili 202 dok je proces priprema. Klijent tada pita ponovo."""
    lokacija = db.session.get(Location, id)
    if lokacija is None:
        return {"greska": "Lokacija ne postoji."}, 404
    veza = uzmi_redis()
    koordinate = [float(lokacija.latitude), float(lokacija.longitude)]

    podaci = sveza_prognoza(veza, id, koordinate)
    if podaci:
        return podaci
    if prekidac_otvoren(veza) or poslednji_pokusaj_nije_uspeo(id):
        podaci = poslednja_prognoza(veza, id, koordinate)
        return podaci or ({"greska": "Prognoza trenutno nije dostupna."}, 503)

    pokreni_ocenjivanje(id, koordinate)
    return {"status": "u_obradi"}, 202

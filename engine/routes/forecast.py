# Prognoza i ocena povoljnosti dana za ribolov (Gordana).

from flask import Blueprint

from extensions import uzmi_redis
from routes.provere import postojeca_lokacija
from services.obrada_prognoze import pokreni_ocenjivanje, poslednji_pokusaj_nije_uspeo
from services.prognoza_kes import poslednja_prognoza, sveza_prognoza
from services.weather import prekidac_prognoze

forecast_bp = Blueprint("forecast", __name__, url_prefix="/api/locations")


@forecast_bp.get("/<int:id>/forecast")
@postojeca_lokacija
def prognoza(lokacija):
    """Vraća prognozu iz keša, ili 202 dok je proces priprema. Klijent tada pita ponovo."""
    veza = uzmi_redis()
    koordinate = [float(lokacija.latitude), float(lokacija.longitude)]

    podaci = sveza_prognoza(veza, lokacija.id, koordinate)
    if podaci:
        return podaci
    if prekidac_prognoze(veza).otvoren() or poslednji_pokusaj_nije_uspeo(lokacija.id):
        podaci = poslednja_prognoza(veza, lokacija.id, koordinate)
        return podaci or ({"greska": "Prognoza trenutno nije dostupna."}, 503)

    pokreni_ocenjivanje(lokacija.id, koordinate)
    return {"status": "u_obradi"}, 202

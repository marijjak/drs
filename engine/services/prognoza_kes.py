# Čuvanje prognoze u Redisu: sveža važi 30 minuta, a rezerva ceo dan.

import json
from datetime import datetime

from services.vreme import utc_iso

SVEZA_TRAJE = 30 * 60
REZERVA_TRAJE = 24 * 60 * 60

NAPOMENA = "Prognoza trenutno ne može da se osveži, pa prikazani podaci možda nisu aktuelni."


def sacuvaj_prognozu(veza, lokacija_id, koordinate, dani):
    podaci = json.dumps({
        "koordinate": koordinate,
        "preuzeto": utc_iso(datetime.utcnow().replace(microsecond=0)),
        "zastarelo": False,
        "napomena": None,
        "dani": dani,
    })
    veza.set(f"weather:{lokacija_id}", podaci, ex=SVEZA_TRAJE)
    veza.set(f"weather_last:{lokacija_id}", podaci, ex=REZERVA_TRAJE)


def _procitaj(veza, kljuc, koordinate):
    podaci = json.loads(veza.get(kljuc) or "null")
    # Kad autor promeni koordinate lokacije, stara prognoza više ne važi.
    return podaci if podaci and podaci["koordinate"] == koordinate else None


def sveza_prognoza(veza, lokacija_id, koordinate):
    """Prognoza mlađa od 30 minuta, ili None."""
    return _procitaj(veza, f"weather:{lokacija_id}", koordinate)


def poslednja_prognoza(veza, lokacija_id, koordinate):
    """Rezerva kad Open-Meteo ne radi: poslednja prognoza iz prethodna 24 sata, ili None."""
    podaci = _procitaj(veza, f"weather_last:{lokacija_id}", koordinate)
    return {**podaci, "zastarelo": True, "napomena": NAPOMENA} if podaci else None

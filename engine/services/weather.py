# Prognoza sa Open-Meteo preko prekidača.

from services.open_meteo import GRESKE, preuzmi_dane
from services.prekidac import Prekidac, PrekidacOtvoren


class PrognozaNedostupna(Exception):
    pass


def prekidac_prognoze(veza):
    return Prekidac(veza, "weather")


def preuzmi_prognozu(veza, api_url, latitude, longitude):
    """Vraća listu dana, ili baca PrognozaNedostupna."""
    try:
        return prekidac_prognoze(veza).pozovi(lambda: preuzmi_dane(api_url, latitude, longitude), GRESKE)
    except (PrekidacOtvoren, *GRESKE) as e:
        raise PrognozaNedostupna(str(e)) from e

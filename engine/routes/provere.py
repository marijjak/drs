# Provere koje se ponavljaju u više ruta (Gordana).

from functools import wraps

from extensions import db
from models.location import Location


def postojeca_lokacija(f):
    """Ruti prosleđuje lokaciju umesto id-a, ili vraća 404 ako ona ne postoji."""

    @wraps(f)
    def proveri(id):
        lokacija = db.session.get(Location, id)
        if lokacija is None:
            return {"greska": "Lokacija ne postoji."}, 404
        return f(lokacija)

    return proveri

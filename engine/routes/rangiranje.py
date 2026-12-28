from flask import Blueprint

from services.cache import AUTORI, POPULARNE, iz_kesa
from services.statistika import popularne_lokacije, top_autori

rangiranje_bp = Blueprint("rangiranje", __name__, url_prefix="/api")


@rangiranje_bp.get("/locations/popular")
def popularne():
    return {"lokacije": iz_kesa(POPULARNE, popularne_lokacije)}


@rangiranje_bp.get("/authors/top")
def autori():
    return {"autori": iz_kesa(AUTORI, lambda: top_autori(sa_id=True))}

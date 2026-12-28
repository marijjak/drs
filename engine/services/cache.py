import json

from flask import current_app
from redis.exceptions import RedisError

from extensions import uzmi_redis

POPULARNE = "popular_locations"
AUTORI = "top_authors"
TTL = 10 * 60


def iz_kesa(kljuc, ucitaj):
    redis = uzmi_redis()
    try:
        zapis = redis.get(kljuc)
        if zapis is not None:
            return json.loads(zapis)
    except RedisError:
        current_app.logger.warning("Redis nije dostupan, čitam iz baze.")
        return ucitaj()
    except json.JSONDecodeError:
        current_app.logger.warning("Neispravan zapis u kešu za %s.", kljuc)

    podaci = ucitaj()
    try:
        redis.setex(kljuc, TTL, json.dumps(podaci, ensure_ascii=False))
    except RedisError:
        current_app.logger.warning("Neuspešan upis u keš za %s.", kljuc)
    return podaci


def invalidate_location_caches():
    """Posle uspešne izmene lokacije, ocene ili omiljenih ukloni obe liste."""
    try:
        uzmi_redis().delete(POPULARNE, AUTORI)
    except RedisError:
        # Promena je već sačuvana u bazi. Stari podaci ističu za najviše 10 minuta.
        current_app.logger.warning("Brisanje keša lokacija i autora nije uspelo.")

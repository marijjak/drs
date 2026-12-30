# Priprema prognoze u zasebnim procesima.
#
# Posao radi proces pokrenut iz rute, pa HTTP zahtev ne čeka Open-Meteo. Svaki dan se
# ocenjuje u posebnom procesu (Pool).

from multiprocessing import Pool, Process

import redis
from flask import current_app

from extensions import uzmi_redis
from services.prognoza_kes import sacuvaj_prognozu
from services.scoring import oceni_dan
from services.weather import preuzmi_prognozu

# Ako proces padne pre kraja, posle 30 sekundi može da se pokrene novi.
OBRADA_TRAJE = 30
# Posle neuspeha se 10 sekundi ne pokušava ponovo, da klijent za to vreme dobije odgovor.
NEUSPEH_TRAJE = 10


def _kljuc_obrade(lokacija_id):
    return f"weather_obrada:{lokacija_id}"


def _kljuc_neuspeha(lokacija_id):
    return f"weather_greska:{lokacija_id}"


def _obradi(redis_url, api_url, lokacija_id, koordinate):
    # Zaseban proces otvara svoju vezu sa Redisom, jer se veza ne sme deliti između procesa.
    veza = redis.from_url(redis_url, decode_responses=True)
    try:
        dani = preuzmi_prognozu(veza, api_url, *koordinate)
        with Pool(len(dani)) as pool:
            ocenjeni = pool.map(oceni_dan, dani)
        sacuvaj_prognozu(veza, lokacija_id, koordinate, ocenjeni)
    except Exception:
        veza.set(_kljuc_neuspeha(lokacija_id), 1, ex=NEUSPEH_TRAJE)
        raise
    finally:
        veza.delete(_kljuc_obrade(lokacija_id))


def poslednji_pokusaj_nije_uspeo(lokacija_id):
    return bool(uzmi_redis().exists(_kljuc_neuspeha(lokacija_id)))


def pokreni_ocenjivanje(lokacija_id, koordinate):
    """Pokreće proces koji preuzima i ocenjuje prognozu, osim ako za tu lokaciju već radi."""
    # nx=True: ključ postavlja samo prvi zahtev, pa se za istu lokaciju ne prave dva procesa.
    if not uzmi_redis().set(_kljuc_obrade(lokacija_id), 1, nx=True, ex=OBRADA_TRAJE):
        return
    podesavanja = current_app.config
    Process(
        target=_obradi,
        args=(podesavanja["REDIS_URL"], podesavanja["WEATHER_API_URL"], lokacija_id, koordinate),
    ).start()

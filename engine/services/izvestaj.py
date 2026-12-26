# Pravljenje PDF izveštaja u pozadini.
#
# PDF se pravi u zasebnom procesu, pa HTTP zahtev ne čeka. Proces dobija gotove
# podatke i ne koristi bazu, a kad završi, upisuje status u Redis.

import os
import time
from multiprocessing import Process
from uuid import uuid4

import redis
from flask import current_app

from extensions import uzmi_redis
from services.pdf import napravi_pdf

U_OBRADI = "u_obradi"
GOTOV = "gotov"
GRESKA = "greska"

# Ako proces padne pre nego što upiše status, izveštaj posle 5 minuta više ne postoji.
TRAJANJE_OBRADE = 5 * 60
TRAJANJE_IZVESTAJA = 60 * 60


def _kljuc(report_id):
    return f"report:{report_id}"


def putanja_izvestaja(report_id):
    return os.path.join(current_app.config["REPORT_FOLDER"], f"{report_id}.pdf")


def status_izvestaja(report_id):
    """Status izveštaja, ili None ako ne postoji ili je istekao."""
    return uzmi_redis().get(_kljuc(report_id))


def _obrisi_stare(folder):
    for fajl in os.scandir(folder):
        if time.time() - fajl.stat().st_mtime > TRAJANJE_IZVESTAJA:
            os.remove(fajl.path)


def _obradi(redis_url, report_id, podaci, putanja):
    # Zaseban proces otvara svoju vezu sa Redisom, jer se veza ne sme deliti između procesa.
    veza = redis.from_url(redis_url)
    try:
        _obrisi_stare(os.path.dirname(putanja))
        napravi_pdf(podaci, putanja)
    except Exception:
        veza.set(_kljuc(report_id), GRESKA, ex=TRAJANJE_IZVESTAJA)
        raise
    veza.set(_kljuc(report_id), GOTOV, ex=TRAJANJE_IZVESTAJA)


def pokreni_izvestaj(podaci):
    """Pokreće pravljenje PDF-a u zasebnom procesu i odmah vraća id izveštaja."""
    report_id = uuid4().hex
    putanja = putanja_izvestaja(report_id)
    os.makedirs(os.path.dirname(putanja), exist_ok=True)
    uzmi_redis().set(_kljuc(report_id), U_OBRADI, ex=TRAJANJE_OBRADE)
    Process(target=_obradi, args=(current_app.config["REDIS_URL"], report_id, podaci, putanja)).start()
    return report_id

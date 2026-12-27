# Ocena povoljnosti dana za ribolov (0-100) i njeno računanje u zasebnim procesima.
#
# Formula je objašnjena u README-u. Svaki dan se ocenjuje u posebnom procesu (Pool),
# a ceo posao radi proces pokrenut iz rute, pa HTTP zahtev ne čeka Open-Meteo.

from multiprocessing import Pool, Process

import redis
from flask import current_app

from extensions import uzmi_redis
from services.weather import preuzmi_prognozu, sacuvaj_prognozu

# Najviše poena i granice: ispod prve i iznad četvrte je 0 poena, između druge i treće su svi.
FORMULA = {
    "promena_pritiska": (25, (0, 0, 2, 10)),       # hPa u odnosu na prethodni dan, bez znaka
    "pritisak": (15, (995, 1010, 1020, 1035)),     # hPa
    "vetar": (25, (0, 0, 15, 40)),                 # km/h
    "temperatura": (25, (0, 12, 24, 35)),          # srednja dnevna, °C
    "padavine": (10, (0, 0, 1, 15)),               # mm
}

UMERENI_OD = 40
POVOLJNI_OD = 70

# Po takvom vremenu nije bezbedno na vodi, pa dan ne može da bude ni umeren.
OPASAN_VETAR = 40
KOD_GRMLJAVINE = 95

SAVETI = {
    "promena_pritiska": "Pritisak se naglo menja, pa riba može slabije da grize.",
    "pritisak": "Pritisak je daleko od uobičajenog, pa riba može slabije da grize.",
    "vetar": "Duva jači vetar, izaberite zaklonjeno mesto.",
    "temperatura": "Temperatura nije povoljna, izaberite prijatniji deo dana.",
    "padavine": "Očekuju se padavine, ponesite kabanicu.",
}
DOBAR_DAN = "Uslovi su dobri, vredi krenuti na vodu."
OPASNO = "Zbog jakog vetra ili grmljavine ne idite na vodu."

# Ako proces padne pre kraja, posle 30 sekundi može da se pokrene novi.
OBRADA_TRAJE = 30
# Posle neuspeha se 10 sekundi ne pokušava ponovo, da klijent za to vreme dobije odgovor.
NEUSPEH_TRAJE = 10


def _kljuc_obrade(lokacija_id):
    return f"weather_obrada:{lokacija_id}"


def _kljuc_neuspeha(lokacija_id):
    return f"weather_greska:{lokacija_id}"


def deo_poena(vrednost, granice):
    """Broj od 0 do 1: 1 u idealnom opsegu, a van njega ravnomerno opada do 0."""
    nula_ispod, idealno_od, idealno_do, nula_iznad = granice
    if vrednost < idealno_od:
        return max(0, (vrednost - nula_ispod) / (idealno_od - nula_ispod))
    if vrednost > idealno_do:
        return max(0, (nula_iznad - vrednost) / (nula_iznad - idealno_do))
    return 1


def oceni_dan(dan):
    """Dodaje danu ocenu, kategoriju i preporuku."""
    vrednosti = {
        "promena_pritiska": abs(dan["promena_pritiska"]),
        "pritisak": dan["pritisak_hpa"],
        "vetar": dan["vetar_kmh"],
        "temperatura": (dan["temp_min"] + dan["temp_max"]) / 2,
        "padavine": dan["padavine_mm"],
    }
    izgubljeno = {
        ime: najvise * (1 - deo_poena(vrednosti[ime], granice))
        for ime, (najvise, granice) in FORMULA.items()
    }
    ocena = round(100 - sum(izgubljeno.values()))
    opasno = dan["vetar_kmh"] >= OPASAN_VETAR or dan["kod_vremena"] >= KOD_GRMLJAVINE
    if opasno:
        ocena = min(ocena, UMERENI_OD - 1)

    if ocena >= POVOLJNI_OD:
        kategorija, preporuka = "povoljni", DOBAR_DAN
    else:
        kategorija = "umereni" if ocena >= UMERENI_OD else "nepovoljni"
        # Savet se odnosi na parametar zbog kog je izgubljeno najviše poena.
        preporuka = OPASNO if opasno else SAVETI[max(izgubljeno, key=izgubljeno.get)]
    return {**dan, "ocena": ocena, "kategorija": kategorija, "preporuka": preporuka}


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

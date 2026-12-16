import time

from flask import current_app

from extensions import uzmi_redis


def _kljuc_pokusaja(email):
    return f"login_fail:{email}"


def _kljuc_blokade(email):
    return f"login_block:{email}"


def _kljuc_crne_liste(jti):
    return f"blacklist:{jti}"


def preostala_blokada(email):
    return max(uzmi_redis().ttl(_kljuc_blokade(email)), 0)


def zabelezi_neuspeh(email):
    r = uzmi_redis()
    trajanje = current_app.config["BLOKADA_SEKUNDI"]

    with r.pipeline() as p:
        p.incr(_kljuc_pokusaja(email))
        p.expire(_kljuc_pokusaja(email), trajanje)
        pokusaji = p.execute()[0]

    preostalo = current_app.config["MAX_NEUSPESNIH_PRIJAVA"] - pokusaji
    if preostalo <= 0:
        with r.pipeline() as p:
            p.set(_kljuc_blokade(email), 1, ex=trajanje)
            p.delete(_kljuc_pokusaja(email))
            p.execute()
        return 0
    return preostalo


def obrisi_neuspehe(email):
    uzmi_redis().delete(_kljuc_pokusaja(email))


def stavi_na_crnu_listu(jti, istice):
    preostalo = int(istice - time.time()) + 1
    if preostalo > 0:
        uzmi_redis().set(_kljuc_crne_liste(jti), 1, ex=preostalo)


def je_na_crnoj_listi(jti):
    return uzmi_redis().exists(_kljuc_crne_liste(jti)) == 1

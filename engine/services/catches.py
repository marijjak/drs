# Pomoćne funkcije za dnevnik ulova (bez baze, pa se lako testiraju).


def rekordni_ulov(ulovi):
    """Vraća ulov sa najtežom ribom, ili None ako ulova nema.

    Ako dve ribe imaju istu težinu, rekord ostaje onoj koja je pre upisana.
    """
    return max(ulovi, key=lambda u: (u.tezina_kg, -u.id), default=None)

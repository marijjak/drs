# Pomoćne funkcije za ocene lokacija (bez baze, pa se lako testiraju).

MIN_OCENA = 1
MAX_OCENA = 5


def validiraj_ocenu(vrednost):
    """Proverava ocenu i vraća je kao int.

    Dozvoljen je samo ceo broj od 1 do 5. Za sve ostalo baca ValueError
    sa porukom, a ruta tada vraća 400 sa tom porukom.
    """
    # bool je u Pythonu podklasa int-a (True == 1), pa ga posebno odbijamo
    if isinstance(vrednost, bool) or not isinstance(vrednost, int):
        raise ValueError("Ocena mora biti ceo broj.")
    if vrednost < MIN_OCENA or vrednost > MAX_OCENA:
        raise ValueError(f"Ocena mora biti između {MIN_OCENA} i {MAX_OCENA}.")
    return vrednost


def prosecna_ocena(ocene):
    """Vraća prosek liste ocena zaokružen na 2 decimale, ili None ako ocena nema."""
    ocene = list(ocene)
    if not ocene:
        return None
    return round(sum(ocene) / len(ocene), 2)

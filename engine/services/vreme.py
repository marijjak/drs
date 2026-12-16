# Vreme (Marija). U bazi se čuva UTC, a baza ne pamti vremensku zonu.

from datetime import timezone


def utc_iso(vreme):
    """UTC vreme iz baze kao ISO tekst sa zonom (+00:00), ili None.

    Bez zone bi browser mislio da je vreme lokalno, pa bi kasnilo sat (zimi) ili dva (leti).
    """
    return vreme.replace(tzinfo=timezone.utc).isoformat() if vreme else None

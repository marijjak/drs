# Obaveštavanje pratilaca lokacije o novom ulovu.

from models.follow import Follow
from sockets.notifications_ws import notify_users


POLJA_PORUKE = ("location_id", "lokacija", "korisnik", "vrsta", "tezina_kg")


def _poruka(ulov):
    podaci = ulov.to_dict()
    return {"tip": "nov_ulov", "ulov_id": ulov.id, **{polje: podaci[polje] for polje in POLJA_PORUKE}}


def javi_pratiocima(ulov):
    """Šalje obaveštenje svima koji prate lokaciju, osim onome ko je zabeležio ulov."""
    pratioci = Follow.query.filter(Follow.location_id == ulov.location_id, Follow.user_id != ulov.user_id)
    notify_users({p.user_id for p in pratioci}, _poruka(ulov))

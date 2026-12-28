# Obaveštavanje pratilaca lokacije o novom ulovu.

from models.follow import Follow
from sockets.notifications_ws import notify_users


def javi_pratiocima(ulov):
    """Šalje obaveštenje svima koji prate lokaciju, osim onome ko je zabeležio ulov."""
    pratioci = Follow.query.filter(Follow.location_id == ulov.location_id, Follow.user_id != ulov.user_id)
    podaci = ulov.to_dict()
    polja = ("location_id", "lokacija", "korisnik", "vrsta", "tezina_kg")
    notify_users(
        {p.user_id for p in pratioci},
        {"tip": "nov_ulov", "ulov_id": ulov.id, **{polje: podaci[polje] for polje in polja}},
    )

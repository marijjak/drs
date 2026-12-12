# Redis keš za lokacije (popular_locations, top_authors).
# Ovaj fajl popunjava Višnja (Redis keš i invalidacija).
# Za sada postoji samo prazna funkcija, da bi rute za ocene i omiljene
# (Gordana) mogle već sada da je pozivaju.


def invalidate_location_caches():
    """Briše keširane liste koje zavise od lokacija, ocena i omiljenih.

    Poziva se posle: dodavanja, izmene ili brisanja lokacije,
    nove ocene i dodavanja ili uklanjanja iz omiljenih.

    TODO (Višnja): obrisati ključeve popular_locations i top_authors iz Redis-a.
    """
    pass

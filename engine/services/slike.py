# Provera, čuvanje i brisanje slika (samo jpg/png, ograničena veličina).

import os
import uuid
from contextlib import suppress

MAX_VELICINA_SLIKE = 2 * 1024 * 1024  # 2 MB

# Prvi bajtovi fajla ("magični brojevi"), da se ne veruje samo ekstenziji.
_POTPISI = {
    "png": b"\x89PNG\r\n\x1a\n",
    "jpg": b"\xff\xd8\xff",
}
_EKSTENZIJE = {"png": "png", "jpg": "jpg", "jpeg": "jpg"}


def proveri_sliku(ime_fajla, sadrzaj, max_velicina=MAX_VELICINA_SLIKE):
    """Vraća ekstenziju ("jpg" ili "png") ili baca ValueError sa porukom."""
    if not ime_fajla or "." not in ime_fajla:
        raise ValueError("Fajl mora imati ekstenziju .jpg ili .png.")
    ekstenzija = _EKSTENZIJE.get(ime_fajla.rsplit(".", 1)[1].lower())
    if ekstenzija is None:
        raise ValueError("Dozvoljene su samo slike .jpg i .png.")
    if not sadrzaj:
        raise ValueError("Fajl je prazan.")
    if len(sadrzaj) > max_velicina:
        raise ValueError(f"Slika može imati najviše {max_velicina // (1024 * 1024)} MB.")
    if not sadrzaj.startswith(_POTPISI[ekstenzija]):
        raise ValueError("Sadržaj fajla nije ispravna .jpg ili .png slika.")
    return ekstenzija


def sacuvaj_sliku(sadrzaj, ekstenzija, folder):
    """Čuva sliku pod nasumičnim imenom (da se ne pregaze tuđe) i vraća to ime."""
    os.makedirs(folder, exist_ok=True)
    ime = f"{uuid.uuid4().hex}.{ekstenzija}"
    with open(os.path.join(folder, ime), "wb") as f:
        f.write(sadrzaj)
    return ime


def obrisi_slike(imena, folder):
    """Briše slike iz foldera. Poziva se tek kad je promena sačuvana u bazi."""
    for ime in imena:
        if ime:
            # Podaci su već promenjeni, pa zahtev ne sme da padne zbog fajla koji ne može da se obriše.
            with suppress(OSError):
                os.remove(os.path.join(folder, ime))

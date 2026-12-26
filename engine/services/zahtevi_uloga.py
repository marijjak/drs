# Zahtevi za ulogu autora (Marija).
#
# Pravila bez baze: ko sme da pošalje zahtev, kako admin donosi odluku
# i poruka za /ws/admin. Rute (routes/users.py, routes/admin.py) samo
# pozivaju ove funkcije, pa se pravila testiraju i bez baze.

# Uloge korisnika (uskladiti sa User modelom kad ga Lana doda)
ULOGA_RIBOLOVAC = "ribolovac"
ULOGA_AUTOR = "autor"
ULOGA_ADMIN = "admin"

# Stanja zahteva
NA_CEKANJU = "na_cekanju"
ODOBREN = "odobren"
ODBIJEN = "odbijen"


def proveri_moze_da_posalje(uloga, ima_zahtev_na_cekanju):
    """Baca ValueError ako korisnik ne sme da pošalje nov zahtev za ulogu autora."""
    if uloga != ULOGA_RIBOLOVAC:
        raise ValueError("Zahtev za ulogu autora može da pošalje samo ribolovac.")
    if ima_zahtev_na_cekanju:
        raise ValueError("Već imate zahtev koji čeka odluku administratora.")


def obradi_odluku(trenutni_status, odluka, razlog=None):
    """Proverava odluku administratora i vraća (novi_status, razlog).

    odluka: "odobren" ili "odbijen". Kod odbijanja je razlog obavezan
    (traži ga specifikacija). Kod odobrenja se razlog ne čuva.
    Za sve neispravno baca ValueError, a ruta tada vraća 400 sa tom porukom.
    """
    if trenutni_status != NA_CEKANJU:
        raise ValueError("Zahtev je već obrađen.")
    if odluka not in (ODOBREN, ODBIJEN):
        raise ValueError(f"Odluka mora biti '{ODOBREN}' ili '{ODBIJEN}'.")
    if odluka == ODBIJEN:
        if not isinstance(razlog, str) or not razlog.strip():
            raise ValueError("Za odbijanje zahteva mora se navesti razlog.")
        return ODBIJEN, razlog.strip()
    return ODOBREN, None


def nova_uloga(status, trenutna_uloga):
    """Uloga posle odluke: samo odobren ribolovac postaje autor, inače se uloga ne menja."""
    if status == ODOBREN and trenutna_uloga == ULOGA_RIBOLOVAC:
        return ULOGA_AUTOR
    return trenutna_uloga


def poruka_za_admine(zahtev_id, korisnik_id, ime, vreme=None):
    """Poruka koja se šalje preko notify_admins() kad stigne nov zahtev."""
    return {
        "tip": "nov_zahtev_za_ulogu",
        "zahtev_id": zahtev_id,
        "korisnik_id": korisnik_id,
        "ime": ime,
        "vreme": vreme,
    }


def mejl_o_odluci(ime, status, razlog=None):
    """Naslov i tekst mejla koji korisnik dobija kad administrator donese odluku."""
    if status == ODOBREN:
        return (
            "Zahtev za ulogu autora je odobren",
            f"Zdravo {ime},\n\nvaš zahtev za ulogu autora je odobren. "
            "Sada možete da objavljujete ribolovne lokacije.",
        )
    return (
        "Zahtev za ulogu autora je odbijen",
        f"Zdravo {ime},\n\nvaš zahtev za ulogu autora je odbijen.\nRazlog: {razlog}",
    )

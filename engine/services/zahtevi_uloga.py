# Zahtevi za ulogu autora.
#
# Pravila bez baze: ko sme da pošalje zahtev, koju ulogu korisnik dobija
# posle odluke, i tekst poruke za /ws/admin i mejla. Rute (routes/users.py,
# routes/admin.py) samo pozivaju ove funkcije, pa se pravila testiraju i bez baze.

# Uloge korisnika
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

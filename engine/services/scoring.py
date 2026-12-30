# Ocena povoljnosti dana za ribolov (0-100). Samo računanje, bez Redisa i procesa.
#
# Formula je objašnjena u README-u.

# Najviše poena i granice: ispod prve i iznad četvrte je 0 poena, između druge i treće su svi.
FORMULA = {
    "promena_pritiska": (25, (0, 0, 2, 10)),       # hPa u odnosu na prethodni dan, bez znaka
    "pritisak": (15, (995, 1010, 1020, 1035)),     # hPa
    "vetar": (25, (0, 0, 15, 40)),                 # km/h
    "temperatura": (25, (0, 12, 24, 35)),          # srednja dnevna, °C
    "padavine": (10, (0, 0, 1, 15)),               # mm
}

UMERENI_OD = 40
POVOLJNI_OD = 70

# Po takvom vremenu nije bezbedno na vodi, pa dan ne može da bude ni umeren.
OPASAN_VETAR = 40
KOD_GRMLJAVINE = 95

SAVETI = {
    "promena_pritiska": "Pritisak se naglo menja, pa riba može slabije da grize.",
    "pritisak": "Pritisak je daleko od uobičajenog, pa riba može slabije da grize.",
    "vetar": "Duva jači vetar, izaberite zaklonjeno mesto.",
    "temperatura": "Temperatura nije povoljna, izaberite prijatniji deo dana.",
    "padavine": "Očekuju se padavine, ponesite kabanicu.",
}
DOBAR_DAN = "Uslovi su dobri, vredi krenuti na vodu."
OPASNO = "Zbog jakog vetra ili grmljavine ne idite na vodu."


def deo_poena(vrednost, granice):
    """Broj od 0 do 1: 1 u idealnom opsegu, a van njega ravnomerno opada do 0."""
    nula_ispod, idealno_od, idealno_do, nula_iznad = granice
    if vrednost < idealno_od:
        return max(0, (vrednost - nula_ispod) / (idealno_od - nula_ispod))
    if vrednost > idealno_do:
        return max(0, (nula_iznad - vrednost) / (nula_iznad - idealno_do))
    return 1


def _izgubljeni_poeni(dan):
    """Koliko je poena dan izgubio na svakom parametru iz formule."""
    vrednosti = {
        "promena_pritiska": abs(dan["promena_pritiska"]),
        "pritisak": dan["pritisak_hpa"],
        "vetar": dan["vetar_kmh"],
        "temperatura": (dan["temp_min"] + dan["temp_max"]) / 2,
        "padavine": dan["padavine_mm"],
    }
    return {
        ime: najvise * (1 - deo_poena(vrednosti[ime], granice))
        for ime, (najvise, granice) in FORMULA.items()
    }


def _je_opasan(dan):
    return dan["vetar_kmh"] >= OPASAN_VETAR or dan["kod_vremena"] >= KOD_GRMLJAVINE


def _kategorija(ocena):
    if ocena >= POVOLJNI_OD:
        return "povoljni"
    return "umereni" if ocena >= UMERENI_OD else "nepovoljni"


def _preporuka(kategorija, opasno, izgubljeno):
    if kategorija == "povoljni":
        return DOBAR_DAN
    # Savet se odnosi na parametar zbog kog je izgubljeno najviše poena.
    return OPASNO if opasno else SAVETI[max(izgubljeno, key=izgubljeno.get)]


def oceni_dan(dan):
    """Dodaje danu ocenu, kategoriju i preporuku."""
    izgubljeno = _izgubljeni_poeni(dan)
    opasno = _je_opasan(dan)
    ocena = round(100 - sum(izgubljeno.values()))
    if opasno:
        ocena = min(ocena, UMERENI_OD - 1)
    kategorija = _kategorija(ocena)
    return {**dan, "ocena": ocena, "kategorija": kategorija, "preporuka": _preporuka(kategorija, opasno, izgubljeno)}

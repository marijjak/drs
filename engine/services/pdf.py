# Izgled PDF izveštaja.

import os
from datetime import date
from xml.sax.saxutils import escape

from reportlab.lib import colors
from reportlab.lib.styles import ParagraphStyle
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import Paragraph, SimpleDocTemplate, Table, TableStyle

FOLDER_FONTOVA = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "fonts")
TEKST = ParagraphStyle("tekst", fontName="DejaVu", fontSize=11, leading=16)
NASLOV = ParagraphStyle("naslov", fontName="DejaVu-Bold", fontSize=18, leading=26)
PODNASLOV = ParagraphStyle("podnaslov", fontName="DejaVu-Bold", fontSize=13, leading=18, spaceBefore=20, spaceAfter=8)


def _tabela_autora(autori):
    redovi = [["#", "Autor", "Prosečna ocena", "Broj ocena"]]
    for mesto, autor in enumerate(autori, start=1):
        # Paragraph prelama dugačko ime, a escape čuva znakove kao što je "<".
        ime = Paragraph(escape(autor["ime"]), TEKST)
        redovi.append([mesto, ime, f"{autor['prosecna_ocena']:.2f}", autor["broj_ocena"]])
    return Table(redovi, colWidths=[30, 220, 110, 90], hAlign="LEFT", style=TableStyle([
        ("FONTNAME", (0, 0), (-1, 0), "DejaVu-Bold"),
        ("FONTNAME", (0, 1), (-1, -1), "DejaVu"),
        ("FONTSIZE", (0, 0), (-1, -1), TEKST.fontSize),
        ("LEADING", (0, 0), (-1, -1), TEKST.leading),
        ("LINEBELOW", (0, 0), (-1, -1), 0.5, colors.grey),
        ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
    ]))


def napravi_pdf(podaci, putanja):
    """Pravi PDF od rezultata funkcije statistika.podaci_za_izvestaj()."""
    # Ugrađeni PDF fontovi nemaju č, ć i đ.
    pdfmetrics.registerFont(TTFont("DejaVu", os.path.join(FOLDER_FONTOVA, "DejaVuSans.ttf")))
    pdfmetrics.registerFont(TTFont("DejaVu-Bold", os.path.join(FOLDER_FONTOVA, "DejaVuSans-Bold.ttf")))

    autori = podaci["top_autori"]
    najcesca = podaci["najcesca_vrsta"]
    vrsta = f"{escape(najcesca['vrsta'])} (broj ulova: {najcesca['broj']})" if najcesca else "Još nema ulova."

    SimpleDocTemplate(putanja, title="Izveštaj platforme").build([
        Paragraph("Izveštaj platforme za ribolovne lokacije", NASLOV),
        Paragraph(f"Datum: {date.today():%d.%m.%Y.}", TEKST),
        Paragraph("Top 5 autora po prosečnoj oceni lokacija", PODNASLOV),
        _tabela_autora(autori) if autori else Paragraph("Još nema ocenjenih lokacija.", TEKST),
        Paragraph("Najčešće ulovljena vrsta ribe", PODNASLOV),
        Paragraph(vrsta, TEKST),
        Paragraph("Ukupan broj zabeleženih ulova", PODNASLOV),
        Paragraph(str(podaci["ukupno_ulova"]), TEKST),
    ])

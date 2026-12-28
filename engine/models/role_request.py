from datetime import datetime

from extensions import db
from services.vreme import utc_iso
from services.zahtevi_uloga import NA_CEKANJU, ODBIJEN


class RoleRequest(db.Model):
    """Zahtev ribolovca da dobije ulogu autora."""

    __tablename__ = "role_requests"

    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(
        db.Integer, db.ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    status = db.Column(db.String(20), nullable=False, default=NA_CEKANJU)
    # Dok zahtev čeka odluku ovde je id korisnika, a posle odluke NULL. Zbog unique baza
    # ne dozvoljava dva zahteva na čekanju, ni kad stignu istovremeno (NULL sme da se ponavlja).
    na_cekanju_za = db.Column(db.Integer, unique=True)
    razlog_odbijanja = db.Column(db.String(500))
    datum_zahteva = db.Column(db.DateTime, nullable=False, default=datetime.utcnow)
    datum_odluke = db.Column(db.DateTime)

    def odluci(self, odluka, razlog=None):
        """Upisuje odluku administratora. Telo zahteva je već proverila OdlukaSchema."""
        if self.status != NA_CEKANJU:
            raise ValueError("Zahtev je već obrađen.")
        self.status = odluka
        self.na_cekanju_za = None
        self.razlog_odbijanja = razlog.strip() if odluka == ODBIJEN else None
        self.datum_odluke = datetime.utcnow()

    def to_dict(self):
        return {
            "id": self.id,
            "user_id": self.user_id,
            "status": self.status,
            "razlog_odbijanja": self.razlog_odbijanja,
            "datum_zahteva": utc_iso(self.datum_zahteva),
            "datum_odluke": utc_iso(self.datum_odluke),
        }

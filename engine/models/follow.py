from extensions import db


class Follow(db.Model):
    """Lokacija koju korisnik prati. Pratilac dobija obaveštenje kad neko na njoj zabeleži ulov."""

    __tablename__ = "follows"
    # Isti korisnik može samo jednom da prati istu lokaciju.
    __table_args__ = (db.UniqueConstraint("user_id", "location_id", name="uq_follow_korisnik_lokacija"),)

    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    location_id = db.Column(
        db.Integer, db.ForeignKey("locations.id", ondelete="CASCADE"), nullable=False, index=True
    )

    # Brisanjem korisnika ili lokacije briše se i praćenje.
    korisnik = db.relationship("User", backref=db.backref("pracenja", cascade="all, delete-orphan"))
    lokacija = db.relationship("Location", backref=db.backref("pracenja", cascade="all, delete-orphan"))

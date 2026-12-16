from datetime import datetime

from sqlalchemy.orm import validates
from werkzeug.security import check_password_hash, generate_password_hash

from extensions import db
from services.zahtevi_uloga import ULOGA_RIBOLOVAC


class User(db.Model):
    __tablename__ = "users"

    id = db.Column(db.Integer, primary_key=True)
    ime = db.Column(db.String(50), nullable=False)
    prezime = db.Column(db.String(50), nullable=False)
    email = db.Column(db.String(120), unique=True, nullable=False, index=True)
    lozinka_hash = db.Column(db.String(255), nullable=False)
    datum_rodjenja = db.Column(db.Date, nullable=False)
    pol = db.Column(db.String(10), nullable=False)
    drzava = db.Column(db.String(60), nullable=False)
    ulica = db.Column(db.String(100), nullable=False)
    broj = db.Column(db.String(10), nullable=False)
    uloga = db.Column(db.String(20), nullable=False, default=ULOGA_RIBOLOVAC)
    slika = db.Column(db.String(255))
    datum_kreiranja = db.Column(db.DateTime, nullable=False, default=datetime.utcnow)

    @validates("email")
    def _sredi_email(self, _, vrednost):
        return vrednost.strip().lower()

    def postavi_lozinku(self, lozinka):
        self.lozinka_hash = generate_password_hash(lozinka)

    def proveri_lozinku(self, lozinka):
        return check_password_hash(self.lozinka_hash, lozinka)

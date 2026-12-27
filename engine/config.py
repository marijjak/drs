import os
from datetime import timedelta

from sqlalchemy.engine import URL


def _baza():
    if os.environ.get("DATABASE_URL"):
        return os.environ["DATABASE_URL"]
    return URL.create(
        "mysql+mysqlconnector",
        username=os.environ.get("MYSQL_USER", "ribolov"),
        password=os.environ.get("MYSQL_PASSWORD", ""),
        host=os.environ.get("MYSQL_HOST", "localhost"),
        port=int(os.environ.get("MYSQL_PORT", "3307")),
        database=os.environ.get("MYSQL_DATABASE", "ribolov"),
        query={"charset": "utf8mb4"},
    )


class Config:
    SECRET_KEY = os.environ.get("SECRET_KEY")
    DEBUG = os.environ.get("FLASK_DEBUG", "0") == "1"

    SQLALCHEMY_DATABASE_URI = _baza()
    SQLALCHEMY_ENGINE_OPTIONS = {"pool_pre_ping": True, "pool_recycle": 280}

    JWT_ACCESS_TOKEN_EXPIRES = timedelta(minutes=int(os.environ.get("JWT_TRAJANJE_MIN", "120")))

    REDIS_URL = os.environ.get("REDIS_URL", "redis://localhost:6379/0")
    MAX_NEUSPESNIH_PRIJAVA = 3
    BLOKADA_SEKUNDI = 15 * 60

    CLIENT_ORIGINS = [
        adresa.strip()
        for adresa in os.environ.get("CLIENT_ORIGINS", "http://localhost:5173").split(",")
        if adresa.strip()
    ]

    SMTP_HOST = os.environ.get("SMTP_HOST", "")
    SMTP_PORT = int(os.environ.get("SMTP_PORT") or "587")
    SMTP_USER = os.environ.get("SMTP_USER", "")
    SMTP_PASSWORD = os.environ.get("SMTP_PASSWORD", "")
    SMTP_TLS = os.environ.get("SMTP_TLS", "1") == "1"
    MAIL_FROM = os.environ.get("MAIL_FROM", "ribolov@primer.rs")

    WEATHER_API_URL = "https://api.open-meteo.com/v1/forecast"

    UPLOAD_FOLDER = os.environ.get(
        "UPLOAD_FOLDER", os.path.join(os.path.dirname(os.path.abspath(__file__)), "uploads")
    )
    # Van foldera uploads, jer su slike javne, a izveštaj sme da preuzme samo admin.
    REPORT_FOLDER = os.path.join(os.path.dirname(os.path.abspath(__file__)), "izvestaji")

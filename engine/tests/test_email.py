import os
import smtplib
import time

from services import email
from services.email import send_email


class LazniSMTP:
    poslato = []

    def __init__(self, host, port, timeout):
        self.adresa = (host, port)

    def __enter__(self):
        return self

    def __exit__(self, *args):
        return False

    def starttls(self):
        LazniSMTP.poslato.append("tls")

    def login(self, korisnik, lozinka):
        LazniSMTP.poslato.append(("login", korisnik))

    def send_message(self, poruka):
        LazniSMTP.poslato.append(poruka)


def test_mejl_se_salje_u_zasebnom_procesu(app):
    proces = send_email("pera@primer.rs", "Odobreno", "Čestitamo, Šćepanoviću!")

    assert proces.pid not in (None, os.getpid())
    proces.join(timeout=60)
    assert proces.exitcode == 0


def test_slanje_ne_blokira_zahtev(app):
    app.config.update(SMTP_HOST="10.255.255.1", SMTP_PORT=25)

    pocetak = time.perf_counter()
    proces = send_email("pera@primer.rs", "Naslov", "Tekst")
    trajanje = time.perf_counter() - pocetak

    assert proces.is_alive()
    assert trajanje < 5
    proces.terminate()
    proces.join()


def test_sadrzaj_mejla(monkeypatch):
    LazniSMTP.poslato = []
    monkeypatch.setattr(smtplib, "SMTP", LazniSMTP)

    email._posalji(
        {"SMTP_HOST": "smtp.primer.rs", "SMTP_PORT": 587, "SMTP_USER": "u",
         "SMTP_PASSWORD": "p", "SMTP_TLS": True, "MAIL_FROM": "ribolov@primer.rs"},
        "pera@primer.rs", "Zahtev\r\nodobren", "Čestitamo!",
    )

    tls, login, poruka = LazniSMTP.poslato
    assert (tls, login) == ("tls", ("login", "u"))
    assert poruka["To"] == "pera@primer.rs"
    assert poruka["Subject"] == "Zahtev odobren"
    assert poruka.get_content().strip() == "Čestitamo!"

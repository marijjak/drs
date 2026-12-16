import smtplib
import sys
from email.message import EmailMessage
from multiprocessing import Process

from flask import current_app


def _posalji(podesavanja, primalac, naslov, tekst):
    poruka = EmailMessage()
    poruka["From"] = podesavanja["MAIL_FROM"]
    poruka["To"] = primalac
    poruka["Subject"] = " ".join(naslov.split())
    poruka.set_content(tekst)

    if not podesavanja["SMTP_HOST"]:
        sys.stdout.reconfigure(errors="replace")
        print(
            f"[SMTP_HOST je prazan, mejl se samo ispisuje]\nZa: {primalac}\n"
            f"Naslov: {poruka['Subject']}\n{tekst}",
            flush=True,
        )
        return

    with smtplib.SMTP(podesavanja["SMTP_HOST"], podesavanja["SMTP_PORT"], timeout=15) as server:
        if podesavanja["SMTP_TLS"]:
            server.starttls()
        if podesavanja["SMTP_USER"]:
            server.login(podesavanja["SMTP_USER"], podesavanja["SMTP_PASSWORD"])
        server.send_message(poruka)


def send_email(to, subject, body):
    kljucevi = ("SMTP_HOST", "SMTP_PORT", "SMTP_USER", "SMTP_PASSWORD", "SMTP_TLS", "MAIL_FROM")
    podesavanja = {kljuc: current_app.config[kljuc] for kljuc in kljucevi}
    proces = Process(target=_posalji, args=(podesavanja, to, subject, body))
    proces.start()
    return proces

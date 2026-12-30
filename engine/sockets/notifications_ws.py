# Obaveštenja uživo za prijavljene korisnike (Gordana).

import json
import threading

from flask import request

import auth_veza
from extensions import db, sock

# Otvorene veze kao parovi (id korisnika, WebSocket). Isti korisnik može da ima više otvorenih kartica.
# flask-sock svaku vezu opslužuje u posebnoj niti, pa listu čuvamo lock-om.
veze = []
veze_lock = threading.Lock()


def _ukloni(veza):
    with veze_lock:
        if veza in veze:
            veze.remove(veza)


def odrzavaj_vezu(ws, token):
    """Prijavljuje vezu i drži je otvorenom dok je klijent ne zatvori."""
    korisnik = auth_veza.korisnik_iz_tokena(token) if token else None
    if korisnik is None:
        ws.close(reason=1008, message="Niste prijavljeni.")
        return

    veza = (korisnik.id, ws)
    # Veza traje dugo, pa odmah vraćamo konekciju ka bazi. Inače bi je svaka otvorena kartica zauzela.
    db.session.close()
    with veze_lock:
        veze.append(veza)
    try:
        # Klijent nam ne šalje ništa, čekamo samo da se veza zatvori.
        while True:
            ws.receive()
    finally:
        _ukloni(veza)


@sock.route("/ws/notifications")
def notifications_ws(ws):
    # Klijent šalje JWT kao ?token=..., jer browser ne može da doda zaglavlje WebSocket-u.
    odrzavaj_vezu(ws, request.args.get("token"))


def notify_users(user_ids, data):
    """Šalje JSON poruku na sve otvorene veze datih korisnika."""
    poruka = json.dumps(data)
    with veze_lock:
        primaoci = [veza for veza in veze if veza[0] in user_ids]
    for veza in primaoci:
        try:
            veza[1].send(poruka)
        except Exception:
            # Veza je u međuvremenu pukla. Ulov je već sačuvan, pa zahtev ne sme da padne zbog nje.
            _ukloni(veza)

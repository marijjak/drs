import json
import threading

from flask import request

import auth_veza
from extensions import sock
from services.zahtevi_uloga import ULOGA_ADMIN

# Svi trenutno otvoreni admin WebSocket-i.
# flask-sock svaku konekciju opslužuje u posebnoj niti, pa listu čuvamo lock-om.
admin_sockets = []
admin_sockets_lock = threading.Lock()


def je_admin_token(token):
    """True samo ako token pripada prijavljenom administratoru."""
    if not token:
        return False
    korisnik = auth_veza.korisnik_iz_tokena(token)
    return korisnik is not None and korisnik.uloga == ULOGA_ADMIN


@sock.route("/ws/admin")
def admin_ws(ws):
    # Klijent šalje JWT kao ?token=..., jer browser ne može da doda zaglavlje WebSocket-u.
    if not je_admin_token(request.args.get("token")):
        ws.close(reason=1008, message="Samo za administratore.")
        return

    with admin_sockets_lock:
        admin_sockets.append(ws)
    try:
        # Držimo konekciju otvorenom; klijent nam ne šalje ništa bitno.
        while True:
            ws.receive()
    finally:
        # Klijent se odjavio ili je pukla veza: skidamo socket sa liste.
        with admin_sockets_lock:
            if ws in admin_sockets:
                admin_sockets.remove(ws)


def notify_admins(data):
    """Šalje JSON poruku svim otvorenim admin socketima (npr. nov zahtev za ulogu)."""
    message = json.dumps(data)
    with admin_sockets_lock:
        sockets = list(admin_sockets)
    for ws in sockets:
        try:
            ws.send(message)
        except Exception:
            # Socket je u međuvremenu zatvoren: izbacujemo ga.
            with admin_sockets_lock:
                if ws in admin_sockets:
                    admin_sockets.remove(ws)

import json
import threading

from extensions import sock

# Svi trenutno otvoreni admin WebSocket-i.
# flask-sock svaku konekciju opslužuje u posebnoj niti, pa listu čuvamo lock-om.
admin_sockets = []
admin_sockets_lock = threading.Lock()


@sock.route("/ws/admin")
def admin_ws(ws):
    # TODO (kad Lana doda JWT): pročitati token iz ?token=..., proveriti ga
    # i da je korisnik admin; ako nije, ws.close() i return.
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

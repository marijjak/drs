# Služenje upload-ovanih slika (Marija).

import os

from flask import Blueprint, current_app, send_from_directory

uploads_bp = Blueprint("uploads", __name__)


@uploads_bp.get("/uploads/<ime>")
def slika(ime):
    # Bez prijave, jer <img> u browseru ne može da pošalje JWT u zaglavlju.
    # send_from_directory ne dozvoljava izlazak iz foldera, a za nepostojeći fajl vraća 404.
    return send_from_directory(os.path.abspath(current_app.config["UPLOAD_FOLDER"]), ime)

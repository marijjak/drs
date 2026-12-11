from flask_sock import Sock

# Ekstenzije se prave ovde, a vezuju za aplikaciju u create_app() (init_app).
# Tako ih svi delovi aplikacije uvoze odavde, bez kružnih importa.
sock = Sock()

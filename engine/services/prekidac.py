# Prekidač (circuit breaker): kad spoljni servis više puta ne odgovori, pozivi se kratko pauziraju.

NAJVISE_GRESAKA = 3
PAUZA = 60
GRESKE_SE_PAMTE = 10 * 60


class PrekidacOtvoren(Exception):
    """Pozivi su trenutno pauzirani."""


class Prekidac:
    """Stanje je u Redisu, jer servis pozivaju različiti procesi. Ne zna ništa o servisu koji čuva."""

    def __init__(self, veza, servis):
        self.veza = veza
        self.kljuc_greske = f"cb:{servis}:fails"
        self.kljuc_pauza = f"cb:{servis}:open"

    def otvoren(self):
        return bool(self.veza.exists(self.kljuc_pauza))

    def pozovi(self, funkcija, greske):
        """Poziva funkciju ako nema pauze. Samo izuzeci iz "greske" broje se kao pad servisa."""
        if self.otvoren():
            raise PrekidacOtvoren("Pozivi su pauzirani.")
        try:
            rezultat = funkcija()
        except greske:
            self._zabelezi_gresku()
            raise
        self.veza.delete(self.kljuc_greske)
        return rezultat

    def _zabelezi_gresku(self):
        greske = self.veza.incr(self.kljuc_greske)
        self.veza.expire(self.kljuc_greske, GRESKE_SE_PAMTE)
        # Brojač posle pauze ostaje, pa je za novu pauzu dovoljan samo jedan neuspeo pokušaj.
        if greske >= NAJVISE_GRESAKA:
            self.veza.set(self.kljuc_pauza, 1, ex=PAUZA)

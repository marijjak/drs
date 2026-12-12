from services.cache import invalidate_location_caches


def test_invalidate_location_caches_moze_da_se_pozove():
    # Za sada je prazna funkcija (Višnja je popunjava); ne sme da pukne.
    assert invalidate_location_caches() is None

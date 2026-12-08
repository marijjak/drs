import os


class Config:
    # Tajne se čitaju iz okruženja (.env), nikad se ne pišu direktno u kod
    SECRET_KEY = os.environ.get("SECRET_KEY", "dev-secret")
    DEBUG = os.environ.get("FLASK_DEBUG", "0") == "1"

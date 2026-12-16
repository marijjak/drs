import redis
from flask import current_app
from flask_cors import CORS
from flask_jwt_extended import JWTManager
from flask_sock import Sock
from flask_sqlalchemy import SQLAlchemy

sock = Sock()
db = SQLAlchemy()
jwt = JWTManager()
cors = CORS()


def init_redis(app):
    app.extensions["redis"] = redis.from_url(
        app.config["REDIS_URL"],
        decode_responses=True,
        socket_connect_timeout=3,
        socket_timeout=3,
    )


def uzmi_redis():
    return current_app.extensions["redis"]

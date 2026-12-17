import os
from pathlib import Path

from sqlalchemy import create_engine, event
from sqlalchemy.orm import sessionmaker

root = Path(
    os.getenv("DATA_DIR", Path(__file__).resolve().parents[3] / "data")
).resolve()
root.mkdir(parents=True, exist_ok=True)
engine = create_engine(
    f"sqlite:///{root.as_posix()}/probloomber.db",
    connect_args={"check_same_thread": False, "timeout": 30},
)


@event.listens_for(engine, "connect")
def connect(conn, _):
    conn.execute("pragma journal_mode=WAL")


DB = sessionmaker(engine, expire_on_commit=False)


def fields(obj, *omit):
    return {
        c.name: getattr(obj, c.name)
        for c in obj.__table__.columns
        if c.name not in omit
    }


def rows(db, cls, **kw):
    return db.query(cls).filter_by(**kw).all()


def add(db, cls, **kw):
    record = cls(**kw)
    db.add(record)
    db.flush()
    return record

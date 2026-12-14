import os
import time
from pathlib import Path

from sqlalchemy import (
    JSON,
    Boolean,
    Column,
    Float,
    Index,
    Integer,
    String,
    create_engine,
    event,
    text,
)
from sqlalchemy.orm import declarative_base, sessionmaker

root = Path(
    os.getenv("DATA_DIR", Path(__file__).resolve().parents[1] / "data")
).resolve()
uploads = root / "uploads"
uploads.mkdir(parents=True, exist_ok=True)
engine = create_engine(
    f"sqlite:///{root.as_posix()}/probloomber.db",
    connect_args={"check_same_thread": False, "timeout": 30},
)


@event.listens_for(engine, "connect")
def connect(conn, _):
    conn.execute("pragma journal_mode=WAL")


DB = sessionmaker(engine, expire_on_commit=False)
Base = declarative_base()


def now():
    return int(time.time())


class User(Base):
    __tablename__ = "users"
    id = Column(Integer, primary_key=True)
    login = Column(String, unique=True)
    password = Column(String)
    name = Column(String)
    role = Column(String)
    number = Column(String, default="")
    avatar = Column(String, default="")
    created = Column(Integer, default=now)
    last = Column(Integer, default=now)


class Token(Base):
    __tablename__ = "sessions"
    digest = Column(String, primary_key=True)
    uid = Column(Integer)
    expires = Column(Integer)


class Room(Base):
    __tablename__ = "rooms"
    id = Column(Integer, primary_key=True)
    owner = Column(Integer)
    name = Column(String)
    intro = Column(String, default="")
    code = Column(String, unique=True)
    off = Column(Boolean, default=False)


class Member(Base):
    __tablename__ = "members"
    room = Column(Integer, primary_key=True)
    uid = Column(Integer, primary_key=True)


class Link(Base):
    __tablename__ = "links"
    room = Column(Integer, primary_key=True)
    course = Column(Integer, primary_key=True)


class Course(Base):
    __tablename__ = "courses"
    id = Column(Integer, primary_key=True)
    owner = Column(Integer)
    name = Column(String)
    intro = Column(String, default="")
    cover = Column(String, default="")
    off = Column(Boolean, default=False)


class Node(Base):
    __tablename__ = "nodes"
    id = Column(Integer, primary_key=True)
    course = Column(Integer, index=True)
    parent = Column(Integer, default=0)
    name = Column(String)
    off = Column(Boolean, default=False)


class Material(Base):
    __tablename__ = "materials"
    id = Column(Integer, primary_key=True)
    course = Column(Integer)
    name = Column(String)
    body = Column(String)


class Question(Base):
    __tablename__ = "questions"
    id = Column(Integer, primary_key=True)
    course = Column(Integer, index=True)
    topic = Column(Integer)
    body = Column(JSON)
    off = Column(Boolean, default=False)


class Run(Base):
    __tablename__ = "runs"
    id = Column(Integer, primary_key=True)
    uid = Column(Integer, index=True)
    room = Column(Integer)
    course = Column(Integer)
    mode = Column(String)
    start = Column(Integer)
    deadline = Column(Integer)
    end = Column(Integer)
    updated = Column(Integer)
    status = Column(String, default="active")
    __table_args__ = (
        Index(
            "one_active",
            "uid",
            "course",
            unique=True,
            sqlite_where=text("status='active'"),
        ),
    )


class Answer(Base):
    __tablename__ = "answers"
    id = Column(Integer, primary_key=True)
    run = Column(Integer, index=True)
    qid = Column(Integer, index=True)
    topic = Column(Integer)
    snap = Column(JSON)
    value = Column(JSON)
    score = Column(Float)
    comment = Column(String, default="")
    trace = Column(JSON)


class Mark(Base):
    __tablename__ = "marks"
    uid = Column(Integer, primary_key=True)
    qid = Column(Integer, primary_key=True)
    at = Column(Integer)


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

from sqlalchemy import Column, Integer, String, DateTime, JSON, ForeignKey, Table
from sqlalchemy.orm import relationship
from database import Base
import datetime

# Many-to-many self-referential table for friends
friendships = Table(
    "friendships",
    Base.metadata,
    Column("user_id", Integer, ForeignKey("users.id"), primary_key=True),
    Column("friend_id", Integer, ForeignKey("users.id"), primary_key=True)
)


class User(Base):
    __tablename__ = "users"
    id = Column(Integer, primary_key=True, index=True)
    username = Column(String, unique=True, index=True)
    email = Column(String, unique=True, index=True)
    hashed_password = Column(String)
    name = Column(String, nullable=True)
    birth_year = Column(Integer, nullable=True)
    weight = Column(Integer, nullable=True)       # in lbs or kg, your choice
    height = Column(Integer, nullable=True)       # in cm or inches, your choice
    sex = Column(String, nullable=True)
    profile_image_url = Column(String, nullable=True)

    friends = relationship(
        "User",
        secondary=friendships,
        primaryjoin=id == friendships.c.user_id,
        secondaryjoin=id == friendships.c.friend_id,
        lazy="select"
    )
    sessions = relationship("SessionData", back_populates="user")


class SessionData(Base):
    __tablename__ = "sessions"
    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"))
    timestamp = Column(DateTime, default=datetime.datetime.utcnow)
    barbell_motion = Column(JSON)
    emg_signals = Column(JSON)
    analysis_results = Column(JSON, nullable=True)

    user = relationship("User", back_populates="sessions")
    
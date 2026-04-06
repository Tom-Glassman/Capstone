from pydantic import BaseModel, ConfigDict, EmailStr
from typing import Optional, List
from datetime import datetime


class SessionCreate(BaseModel):
    barbell_motion: Optional[dict] = None
    emg_signals: Optional[dict] = None


class SessionOutSlim(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    user_id: int
    timestamp: datetime
    barbell_motion: Optional[dict] = None
    emg_signals: Optional[dict] = None


class SessionOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    user_id: int
    timestamp: datetime
    barbell_motion: Optional[dict] = None
    emg_signals: Optional[dict] = None
    analysis_results: Optional[dict] = None


class SessionAnalysis(BaseModel):
    session_id: int
    raw_summary: dict
    barbell_metrics: Optional[dict] = None
    emg_metrics: Optional[dict] = None


class SessionUpdate(BaseModel):
    barbell_motion: Optional[dict] = None
    emg_signals: Optional[dict] = None
    analysis_results: Optional[dict] = None


# User Schemas

class UserCreate(BaseModel):
    username: str
    email: EmailStr
    password: str
    name: Optional[str] = None
    birth_year: Optional[int] = None
    weight: Optional[int] = None
    height: Optional[int] = None
    sex: Optional[str] = None


class UserUpdate(BaseModel):
    name: Optional[str] = None
    email: Optional[EmailStr] = None
    birth_year: Optional[int] = None
    weight: Optional[int] = None
    height: Optional[int] = None
    sex: Optional[str] = None
    profile_image_url: Optional[str] = None


class FriendOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    username: str
    name: Optional[str] = None
    profile_image_url: Optional[str] = None


class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    username: str
    email: str
    name: Optional[str] = None
    birth_year: Optional[int] = None
    weight: Optional[int] = None
    height: Optional[int] = None
    sex: Optional[str] = None
    profile_image_url: Optional[str] = None
    friends: List[FriendOut] = []
    sessions: List[SessionOutSlim] = []


# Auth Schemas

class Token(BaseModel):
    access_token: str
    token_type: str

from pydantic import BaseModel
from typing import Optional
from datetime import datetime

class SessionCreate(BaseModel):
    barbell_motion: Optional[dict]
    emg_signals: Optional[dict]


class SessionOut(BaseModel):
    id: int
    user_id: int
    timestamp: datetime
    barbell_motion: Optional[dict]
    emg_signals: Optional[dict]

    class Config:
        orm_mode = True
# User Schemas 

class UserCreate(BaseModel):
    username: str
    password: str


class UserOut(BaseModel):
    id: int
    username: str

    class Config:
        orm_mode = True


# Auth Schemas

class Token(BaseModel):
    access_token: str
    token_type: str

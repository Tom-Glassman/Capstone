from pydantic import BaseModel, ConfigDict
from typing import Optional
from datetime import datetime

class SessionCreate(BaseModel):
    barbell_motion: Optional[dict]=None
    emg_signals: Optional[dict]=None


class SessionOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    user_id: int
    timestamp: datetime
    barbell_motion: Optional[dict]=None
    emg_signals: Optional[dict]=None

# User Schemas

class UserCreate(BaseModel):
    username: str
    password: str


class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    username: str

# Auth Schemas

class Token(BaseModel):
    access_token: str
    token_type: str

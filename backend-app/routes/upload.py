from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
import models
import schemas
import database
import auth

router = APIRouter()

@router.post("/upload", response_model=schemas.SessionOut)
def upload_session(
    session: schemas.SessionCreate,
    db: Session = Depends(database.get_db),
    current_user: models.User = Depends(auth.get_current_user)
):
    db_session = models.SessionData(
        user_id=current_user.id,
        barbell_motion=session.barbell_motion,
        emg_signals=session.emg_signals
    )
    db.add(db_session)
    db.commit()
    db.refresh(db_session)
    return db_session

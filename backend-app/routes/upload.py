from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List
import models
import schemas
import database
import auth
import statistics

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


@router.get("/sessions", response_model=List[schemas.SessionOut])
def get_all_sessions(
    db: Session = Depends(database.get_db),
    current_user: models.User = Depends(auth.get_current_user)
):
    return db.query(models.SessionData).filter(
        models.SessionData.user_id == current_user.id
    ).order_by(models.SessionData.timestamp.desc()).all()


@router.get("/sessions/{session_id}", response_model=schemas.SessionOut)
def get_session(
    session_id: int,
    db: Session = Depends(database.get_db),
    current_user: models.User = Depends(auth.get_current_user)
):
    session = db.query(models.SessionData).filter(
        models.SessionData.id == session_id,
        models.SessionData.user_id == current_user.id
    ).first()
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")
    return session


@router.get("/sessions/{session_id}/analysis", response_model=schemas.SessionAnalysis)
def analyze_session(
    session_id: int,
    db: Session = Depends(database.get_db),
    current_user: models.User = Depends(auth.get_current_user)
):
    session = db.query(models.SessionData).filter(
        models.SessionData.id == session_id,
        models.SessionData.user_id == current_user.id
    ).first()
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")

    # --- Raw summary ---
    raw_summary = {
        "has_barbell_data": session.barbell_motion is not None,
        "has_emg_data": session.emg_signals is not None,
        "timestamp": session.timestamp.isoformat()
    }

    # --- Barbell motion metrics (extend once format is finalized) ---
    barbell_metrics = {}
    if session.barbell_motion:
        data = session.barbell_motion
        # If it's a list of {x, y, z} dicts
        if isinstance(data, list) and len(data) > 0 and isinstance(data[0], dict):
            for axis in ["x", "y", "z"]:
                values = [p[axis] for p in data if axis in p]
                if values:
                    barbell_metrics[f"{axis}_min"] = min(values)
                    barbell_metrics[f"{axis}_max"] = max(values)
                    barbell_metrics[f"{axis}_range"] = max(values) - min(values)
                    barbell_metrics[f"{axis}_mean"] = round(statistics.mean(values), 4)
        else:
            barbell_metrics["raw"] = data  # passthrough until format is defined

    # --- EMG signal metrics (multi-channel) ---
    emg_metrics = {}
    if session.emg_signals:
        channels = session.emg_signals
        # Expects: { "channel_1": [0.1, 0.4, ...], "channel_2": [...], ... }
        if isinstance(channels, dict):
            for channel_name, readings in channels.items():
                if isinstance(readings, list) and readings:
                    emg_metrics[channel_name] = {
                        "sample_count": len(readings),
                        "mean": round(statistics.mean(readings), 4),
                        "max": max(readings),
                        "min": min(readings),
                        "std_dev": round(statistics.stdev(readings), 4) if len(readings) > 1 else 0.0
                    }

    return schemas.SessionAnalysis(
        session_id=session.id,
        raw_summary=raw_summary,
        barbell_metrics=barbell_metrics if barbell_metrics else None,
        emg_metrics=emg_metrics if emg_metrics else None
    )

@router.patch("/sessions/{session_id}", response_model=schemas.SessionOut)
def update_session(
    session_id: int,
    updates: schemas.SessionUpdate,
    db: Session = Depends(database.get_db),
    current_user: models.User = Depends(auth.get_current_user)
):
    session = db.query(models.SessionData).filter(
        models.SessionData.id == session_id,
        models.SessionData.user_id == current_user.id
    ).first()
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")
    for field, value in updates.model_dump(exclude_unset=True).items():
        setattr(session, field, value)
    db.commit()
    db.refresh(session)
    return session

@router.delete("/sessions/{session_id}", status_code=204)
def delete_session(
    session_id: int,
    db: Session = Depends(database.get_db),
    current_user: models.User = Depends(auth.get_current_user)
):
    session = db.query(models.SessionData).filter(
        models.SessionData.id == session_id,
        models.SessionData.user_id == current_user.id
    ).first()
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")
    db.delete(session)
    db.commit()
    
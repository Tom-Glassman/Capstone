from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
import schemas
import models
import database
import auth
from sqlalchemy.exc import IntegrityError
import traceback

router = APIRouter()

@router.post("/register", response_model=schemas.UserOut)
def register(user: schemas.UserCreate, db: Session = Depends(database.get_db)):
    try:
        print(f"Attempting to register user: {user.username}")
        hashed_pw = auth.get_password_hash(user.password)
        print(f"Password hashed successfully")
        
        db_user = models.User(
            username=user.username,
            hashed_password=hashed_pw
        )
        db.add(db_user)
        print("User added to session")
        
        db.commit()
        print("Committed to database")
        
        db.refresh(db_user)
        print(f"User created with ID: {db_user.id}")
        return db_user

    except IntegrityError as e:
        print(f"IntegrityError: {e}")
        db.rollback()
        raise HTTPException(
            status_code=400,
            detail="Username already exists"
        )
    except Exception as e:
        print(f"Unexpected error: {e}")
        print(traceback.format_exc())
        db.rollback()
        raise HTTPException(
            status_code=500,
            detail=f"Registration failed: {str(e)}"
        )

@router.post("/token", response_model=schemas.Token)
def login(
    form_data: schemas.UserCreate,
    db: Session = Depends(database.get_db)
):
    user = auth.authenticate_user(db, form_data.username, form_data.password)
    if not user:
        raise HTTPException(status_code=401)
    token = auth.create_access_token({"sub": user.username})
    return {"access_token": token, "token_type": "bearer"}

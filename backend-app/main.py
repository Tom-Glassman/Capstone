from fastapi import FastAPI
from app.routes import users, upload
from .database import Base, engine

Base.metadata.create_all(bind=engine)

app = FastAPI()
app.include_router(users.router, prefix="/auth", tags=["Auth"])
app.include_router(upload.router, prefix="/api", tags=["Data"])

# test
from sqlalchemy import text

@app.get("/test-db")
def test_db():
    from app.database import engine
    with engine.connect() as conn:
        result = conn.execute(text("SELECT 1"))
        return {"db": "connected"}

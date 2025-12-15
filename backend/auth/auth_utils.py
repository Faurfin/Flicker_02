from passlib.context import CryptContext
from jose import JWTError, jwt
from datetime import datetime, timedelta
import os
from dotenv import load_dotenv

load_dotenv()

SECRET_KEY = 'EDWOFDPIFKDASFDIFFEW4A589R4IO7RIA;EJFKD'
ALGORITHM = "HS256"
# Токен действителен 365 дней (1 год) - как в Telegram веб-версии
# Пользователь остается авторизованным долго, пока не выйдет вручную
ACCESS_TOKEN_EXPIRE_DAYS = 365
if not SECRET_KEY or not ALGORITHM:
    raise ValueError("SECRET_KEY и ALGORITHM должны быть установлены в .env файле.")

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")

def hash_password(password: str):
    return pwd_context.hash(password)

def verify_password(plain_password: str, hashed_password: str):
    return pwd_context.verify(plain_password, hashed_password)

def create_access_token(data: dict):
    to_encode = data.copy()
    expire = datetime.utcnow() + timedelta(days=ACCESS_TOKEN_EXPIRE_DAYS)
    to_encode.update({"exp": expire})
    encoded_jwt = jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)
    return encoded_jwt
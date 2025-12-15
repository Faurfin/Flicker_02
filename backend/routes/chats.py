# backend/chats.py
from fastapi import (
    APIRouter, Depends, Form, HTTPException, 
    status, Request, UploadFile, File,
    WebSocket, WebSocketDisconnect
)
from fastapi.responses import HTMLResponse, JSONResponse, RedirectResponse
from fastapi.templating import Jinja2Templates
from typing import Annotated, Optional, Dict, Any, List
from datetime import datetime, timezone, timedelta
from bson import ObjectId
import uuid
import shutil
from pathlib import Path
from mimetypes import guess_type
from urllib.parse import quote, urlparse
from pydantic import BaseModel
import json      
import asyncio   
import subprocess
import tempfile
import re
import os

import backend.db.database as db_module
from backend.dependencies import get_current_user
import aiohttp
from bs4 import BeautifulSoup

# --- (Блок импортов и настроек Jinja - без изменений) ---
BASE_DIR = Path(__file__).resolve().parent.parent.parent
CHATS_TEMPLATES_DIR = BASE_DIR / "frontend" / "chats"
chats_templates = Jinja2Templates(directory=str(CHATS_TEMPLATES_DIR))
def format_time_filter(timestamp):
    if not timestamp: return ""
    try:
        # Определяем локальный часовой пояс (UTC+3 для России)
        local_tz = timezone(timedelta(hours=3))
        
        if isinstance(timestamp, datetime):
            # Если datetime уже есть, конвертируем в локальный часовой пояс
            if timestamp.tzinfo is None:
                # Если нет информации о часовом поясе, считаем что это UTC
                dt_local = timestamp.replace(tzinfo=timezone.utc).astimezone(local_tz)
            else:
                dt_local = timestamp.astimezone(local_tz)
            return dt_local.strftime("%H:%M")
        
        # Парсим ISO строку
        dt_object = datetime.fromisoformat(timestamp.replace("Z", "+00:00"))
        # Конвертируем в локальный часовой пояс
        dt_local = dt_object.astimezone(local_tz)
        return dt_local.strftime("%H:%M")
    except (ValueError, TypeError): return ""
chats_templates.env.filters["format_time"] = format_time_filter
# Исправляем путь к папке загрузок: используем абсолютный путь относительно PROJECT_ROOT
UPLOAD_DIR = BASE_DIR / "static" / "uploads"
UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
router = APIRouter(tags=["Chats"])
# --- (Конец блока без изменений) ---

# ===================================================================
# === Функция для извлечения превью изображения из ссылки ==========
# ===================================================================
async def extract_link_preview(url: str) -> Optional[str]:
    """
    Извлекает URL превью изображения из ссылки через Open Graph мета-теги.
    Возвращает URL изображения или None, если не удалось извлечь.
    """
    try:
        # Используем Microlink API для получения Open Graph данных
        async with aiohttp.ClientSession() as session:
            try:
                async with session.get(
                    f"https://api.microlink.io/data?url={quote(url, safe='')}",
                    timeout=aiohttp.ClientTimeout(total=5)
                ) as response:
                    if response.status == 200:
                        data = await response.json()
                        # Проверяем наличие изображения в ответе
                        if data.get("data") and data["data"].get("image"):
                            image_url = data["data"]["image"].get("url")
                            if image_url:
                                return image_url
            except Exception:
                pass
            
            # Fallback: парсим HTML напрямую для извлечения og:image
            try:
                async with session.get(
                    url,
                    timeout=aiohttp.ClientTimeout(total=5),
                    headers={"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36"}
                ) as response:
                    if response.status == 200:
                        html = await response.text()
                        soup = BeautifulSoup(html, 'html.parser')
                        
                        # Ищем og:image
                        og_image = soup.find("meta", property="og:image")
                        if og_image and og_image.get("content"):
                            image_url = og_image["content"]
                            # Если относительный URL, делаем абсолютным
                            if image_url.startswith("//"):
                                image_url = "https:" + image_url
                            elif image_url.startswith("/"):
                                parsed = urlparse(url)
                                image_url = f"{parsed.scheme}://{parsed.netloc}{image_url}"
                            return image_url
                        
                        # Ищем twitter:image как fallback
                        twitter_image = soup.find("meta", attrs={"name": "twitter:image"})
                        if twitter_image and twitter_image.get("content"):
                            image_url = twitter_image["content"]
                            if image_url.startswith("//"):
                                image_url = "https:" + image_url
                            elif image_url.startswith("/"):
                                parsed = urlparse(url)
                                image_url = f"{parsed.scheme}://{parsed.netloc}{image_url}"
                            return image_url
            except Exception:
                pass
    except Exception:
        pass
    
    return None

async def extract_link_preview_async(url: str, chat_id: ObjectId, message_id: ObjectId):
    """
    Асинхронно извлекает превью и обновляет сообщение в БД.
    Используется для фонового обновления превью после отправки сообщения.
    """
    try:
        preview_image = await extract_link_preview(url)
        if preview_image:
            chats_collection = db_module.get_chats_collection()
            await chats_collection.update_one(
                {"_id": chat_id, "messages._id": message_id},
                {"$set": {"messages.$.link_preview": preview_image}}
            )
            # Отправляем обновление через WebSocket
            chat = await chats_collection.find_one({"_id": chat_id})
            if chat:
                participants = chat.get("participants", [])
                update_data = {
                    "type": "link_preview_update",
                    "chat_id": str(chat_id),
                    "message_id": str(message_id),
                    "link_preview": preview_image
                }
                await manager.broadcast_to_participants(participants, update_data)
    except Exception as e:
        print(f"Ошибка при извлечении превью в фоне: {e}")
# ===================================================================
# === КОНЕЦ ФУНКЦИИ ================================================
# ===================================================================

def _find_ffmpeg() -> str:
    """
    Ищет ffmpeg в системе. Проверяет PATH и типичные места установки на Windows.
    """
    # Сначала проверяем в PATH
    ffmpeg_path = shutil.which("ffmpeg")
    if ffmpeg_path:
        return ffmpeg_path
    
    # На Windows проверяем типичные места установки
    if os.name == 'nt':  # Windows
        possible_paths = [
            r"C:\ffmpeg\bin\ffmpeg.exe",
            r"C:\Program Files\ffmpeg\bin\ffmpeg.exe",
            r"C:\Program Files (x86)\ffmpeg\bin\ffmpeg.exe",
            os.path.join(os.environ.get("LOCALAPPDATA", ""), "ffmpeg", "bin", "ffmpeg.exe"),
            os.path.join(os.environ.get("PROGRAMFILES", ""), "ffmpeg", "bin", "ffmpeg.exe"),
        ]
        
        for path in possible_paths:
            if path and os.path.exists(path):
                return path
    
    # Если не найден, возвращаем "ffmpeg" для стандартного поиска
    return "ffmpeg"

def _run_ffmpeg_convert(input_path: Path, output_path: Path) -> None:
    """
    Конвертирует входной аудиофайл в MP3 с помощью ffmpeg.
    Требует, чтобы ffmpeg был установлен в системе/контейнере.
    """
    # Проверяем, что входной файл существует
    if not input_path.exists():
        raise RuntimeError(f"Входной файл не найден: {input_path}")
    
    # Проверяем размер входного файла
    input_size = input_path.stat().st_size
    if input_size == 0:
        raise RuntimeError(f"Входной файл пуст: {input_path}")
    
    # Убеждаемся, что директория для выходного файла существует
    output_path.parent.mkdir(parents=True, exist_ok=True)
    
    # Удаляем выходной файл, если он существует
    if output_path.exists():
        try:
            output_path.unlink(missing_ok=True)
        except Exception:
            pass
    
    # Находим ffmpeg
    ffmpeg_exe = _find_ffmpeg()
    
    cmd = [
        ffmpeg_exe,
        "-y",  # Перезаписывать выходной файл
        "-i", str(input_path),
        "-ac", "1",  # Моно
        "-ar", "48000",  # Частота дискретизации
        "-b:a", "96k",  # Битрейт
        "-f", "mp3",  # Формат вывода
        str(output_path),
    ]
    
    try:
        proc = subprocess.run(
            cmd, 
            stdout=subprocess.PIPE, 
            stderr=subprocess.PIPE,
            timeout=30,  # Таймаут 30 секунд
            check=False
        )
        
        if proc.returncode != 0:
            error_msg = proc.stderr.decode('utf-8', errors='ignore')
            raise RuntimeError(f"ffmpeg failed (code {proc.returncode}): {error_msg}")
        
        # Проверяем, что выходной файл был создан
        if not output_path.exists():
            raise RuntimeError(f"Выходной файл не был создан: {output_path}")
        
        # Проверяем размер выходного файла
        output_size = output_path.stat().st_size
        if output_size == 0:
            raise RuntimeError(f"Выходной файл пуст: {output_path}")
            
    except subprocess.TimeoutExpired:
        raise RuntimeError("Конвертация аудио превысила время ожидания (30 секунд)")
    except FileNotFoundError:
        raise RuntimeError(f"ffmpeg не найден по пути: {ffmpeg_exe}. Убедитесь, что ffmpeg установлен и добавлен в PATH, или укажите полный путь к ffmpeg.")

def _probe_duration_seconds(file_path: Path) -> float:
    """
    Получает длительность аудио в секундах через ffprobe.
    Возвращает 0.0 при ошибке.
    """
    try:
        # Проверяем, что файл существует
        if not file_path.exists():
            return 0.0
        
        cmd = [
            "ffprobe",
            "-v", "error",
            "-show_entries", "format=duration",
            "-of", "default=noprint_wrappers=1:nokey=1",
            str(file_path),
        ]
        proc = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True)
        if proc.returncode == 0:
            return float(proc.stdout.strip())
    except Exception:
        pass
    return 0.0

# ===================================================================
# === ConnectionManager (Без изменений) =============================
# ===================================================================
class ConnectionManager:
    def __init__(self):
        self.active_connections: Dict[str, WebSocket] = {}

    async def connect(self, user_email: str, websocket: WebSocket):
        await websocket.accept()
        self.active_connections[user_email] = websocket
        print(f"[WS] connect: {user_email}")

    def disconnect(self, user_email: str):
        if user_email in self.active_connections:
            del self.active_connections[user_email]
        print(f"[WS] disconnect: {user_email}")

    async def send_to_user(self, user_email: str, message_data: dict):
        websocket = self.active_connections.get(user_email)
        if websocket:
            try:
                data = json.dumps(message_data, default=str)
                await websocket.send_text(data)
            except Exception as e:
                print(f"[WS] failed send to {user_email}: {e}")
                self.disconnect(user_email)

    async def broadcast_to_participants(self, participants: List[str], message_data: dict):
        if not participants:
            return
        data = json.dumps(message_data, default=str)
        tasks = []
        for email in participants:
            websocket = self.active_connections.get(email)
            if websocket:
                tasks.append(self._send_text_safe(websocket, data, email))
        if tasks:
            await asyncio.gather(*tasks)

    async def _send_text_safe(self, websocket: WebSocket, data: str, user_email: str):
        try:
            await websocket.send_text(data)
        except Exception as e:
            print(f"[WS] failed send to {user_email}: {e}")
            self.disconnect(user_email)

manager = ConnectionManager()
# ===================================================================
# === КОНЕЦ БЛОКА ===================================================
# ===================================================================


# ===================================================================
# === НОВАЯ ФУНКЦИЯ: Рассылка статуса Online/Offline =================
# ===================================================================
async def broadcast_status_update(user_email: str, status: str, last_seen: Optional[datetime] = None):
    """
    Оповещает всех, у кого есть чат с этим пользователем, о его новом статусе.
    """
    chats_collection = db_module.get_chats_collection()
    
    # 1. Найти все чаты, где участвует пользователь
    user_chats_cursor = chats_collection.find({"participants": user_email}, {"participants": 1})
    
    # 2. Собрать УНИКАЛЬНЫЙ список всех "собеседников" (обозревателей)
    observers = set()
    async for chat in user_chats_cursor:
        for p in chat.get("participants", []):
            if p != user_email:
                observers.add(p)
    
    if not observers:
        return
        
    # 3. Подготовить сообщение
    payload = {
        "type": "status_update",
        "user_email": user_email,
        "status": status,
    }
    if status == "offline" and last_seen:
        payload["last_seen"] = last_seen.isoformat() + "Z"
    
    # 4. Разослать сообщение только тем, кто СЕЙЧАС онлайн
    active_observers = [email for email in observers if email in manager.active_connections]
    if active_observers:
        print(f"[Status] Broadcasting {user_email} is {status} to {active_observers}")
        await manager.broadcast_to_participants(active_observers, payload)
# ===================================================================
# === КОНЕЦ НОВОГО БЛОКА ============================================
# ===================================================================


# ===================================================================
# === WebSocket-эндпоинт (ОБНОВЛЕН) =================================
# ===================================================================
@router.websocket("/ws/{user_email}")
async def websocket_endpoint(websocket: WebSocket, user_email: str):
    # --- Получаем коллекции ---
    users_collection = db_module.get_users_collection()
    chats_collection = db_module.get_chats_collection()
    
    # === ЛОГИКА ПОДКЛЮЧЕНИЯ ===
    await manager.connect(user_email, websocket)
    # 1. Обновить статус в БД
    await users_collection.update_one({"email": user_email}, {"$set": {"last_seen": "online"}})
    # 2. Оповестить контакты, что мы в сети
    await broadcast_status_update(user_email, "online")
    
    try:
        while True:
            raw = await websocket.receive_text()
            try:
                data = json.loads(raw)
            except json.JSONDecodeError:
                continue

            msg_type = data.get("type")
            chat_id_str = data.get("chat_id")

            if msg_type == "ping":
                await websocket.send_json({"type": "pong", "ts": datetime.utcnow().isoformat() + "Z"})
                continue
            
            if not chat_id_str:
                continue

            try:
                chat_oid = ObjectId(chat_id_str)
            except Exception:
                continue # Неверный ID чата

            chat = await chats_collection.find_one({"_id": chat_oid})
            if not chat or user_email not in chat.get("participants", []):
                continue # Чат не найден или юзер не в нем
            
            other_participants = [p for p in chat["participants"] if p != user_email]

            # === ЛОГИКА "ПЕЧАТАЕТ" ===
            if msg_type == "typing" or msg_type == "stopped_typing":
                if not other_participants:
                    continue
                broadcast_data = {
                    "type": msg_type,
                    "chat_id": chat_id_str,
                    "sender_email": user_email
                }
                await manager.broadcast_to_participants(other_participants, broadcast_data)

            # === ЛОГИКА: "ПРОЧИТАТЬ СООБЩЕНИЯ" ===
            elif msg_type == "mark_as_read":
                # (Логика 'mark_as_read' - без изменений)
                await chats_collection.update_one(
                    {"_id": chat_oid},
                    {"$set": {f"unread_count.{user_email}": 0}}
                )
                messages_to_mark_ids = []
                for msg in chat.get("messages", []):
                    if msg.get("sender_id") != user_email and user_email not in msg.get("read_by", []):
                        messages_to_mark_ids.append(msg["_id"])
                if messages_to_mark_ids:
                    await chats_collection.update_one(
                        {"_id": chat_oid},
                        {"$addToSet": {"messages.$[elem].read_by": user_email}},
                        array_filters=[{"elem._id": {"$in": messages_to_mark_ids}}]
                    )
                if other_participants and messages_to_mark_ids:
                    await manager.broadcast_to_participants(other_participants, {
                        "type": "messages_read",
                        "chat_id": chat_id_str,
                        "reader_email": user_email,
                        "message_ids": [str(mid) for mid in messages_to_mark_ids]
                    })

    except WebSocketDisconnect:
        # === ЛОГИКА ОТКЛЮЧЕНИЯ ===
        print(f"[WS] Disconnect detected for {user_email}")
        last_seen_time = datetime.utcnow()
        # 1. Обновить статус в БД
        await users_collection.update_one({"email": user_email}, {"$set": {"last_seen": last_seen_time}})
        # 2. Оповестить контакты, что мы НЕ в сети
        await broadcast_status_update(user_email, "offline", last_seen_time)
        # 3. Отключить из менеджера
        manager.disconnect(user_email)
        
    except Exception as e:
        # === ЛОГИКА ОШИБКИ (аналогично отключению) ===
        print(f"[WS] WebSocket error for {user_email}: {e}")
        last_seen_time = datetime.utcnow()
        await users_collection.update_one({"email": user_email}, {"$set": {"last_seen": last_seen_time}})
        await broadcast_status_update(user_email, "offline", last_seen_time)
        manager.disconnect(user_email)
# ===================================================================
# === КОНЕЦ БЛОКА ===================================================
# ===================================================================


class DeleteMessageBody(BaseModel):
    delete_for_all: bool

# ===================================================================
# Роуты /chats удалены по требованию - логика перенесена в main.py
# ===================================================================


@router.post("/start_chat", summary="Инициировать или открыть личный чат", response_model=Dict[str, str])
async def start_chat_api(current_user: Annotated[Dict[str, Any], Depends(get_current_user)], target_email: Annotated[str, Form()]):
    # ... (без изменений) ...
    users_collection = db_module.get_users_collection()
    chats_collection = db_module.get_chats_collection()
    current_user_email = current_user["email"]
    if current_user_email == target_email:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Нельзя начать чат с самим собой.")
    target_user_exists: Optional[Dict[str, Any]] = await users_collection.find_one({"email": target_email})
    if not target_user_exists:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Целевой пользователь не найден.")
    participants = sorted([current_user_email, target_email])
    existing_chat: Optional[Dict[str, Any]] = await chats_collection.find_one({"participants": participants, "chat_type": "private"})
    if existing_chat:
        chat_id = str(existing_chat["_id"])
    else:
        new_chat_document = {"participants": participants, "messages": [], "created_at": datetime.utcnow(), "last_message_at": datetime.utcnow(), "chat_type": "private", "unread_count": {}}
        insert_result = await chats_collection.insert_one(new_chat_document)
        chat_id = str(insert_result.inserted_id)
    return JSONResponse(content={"chat_id": chat_id})

# ===================================================================
# === get_chat_data (Без изменений) =================================
# ===================================================================
@router.get("/api/chat/{chat_id}", summary="Получить данные конкретного чата")
async def get_chat_data(chat_id: str, current_user: Annotated[Dict[str, Any], Depends(get_current_user)]):
    chats_collection = db_module.get_chats_collection()
    users_collection = db_module.get_users_collection()
    current_user_doc = await users_collection.find_one(
        {"email": current_user["email"]},
        {"contacts": 1}
    )
    contact_map = {}
    if current_user_doc:
        for contact in current_user_doc.get("contacts", []):
            c_email = contact.get("email")
            if not c_email:
                continue
            contact_map[c_email] = contact.get("display_name") or " ".join(
                part for part in [contact.get("first_name"), contact.get("last_name")] if part
            ).strip()
    try:
        chat_oid = ObjectId(chat_id)
    except Exception:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Неверный формат Chat ID.")
    chat: Optional[Dict[str, Any]] = await chats_collection.find_one({"_id": chat_oid})
    if not chat:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Чат не найден.")
    if current_user["email"] not in chat["participants"]:
        raise HTTPException(status_code=status.HTTP_4403_FORBIDDEN, detail="У вас нет доступа к этому чату.")
    
    chat_type = chat.get("chat_type", "private")
    is_group = chat_type == "group" or len(chat["participants"]) > 2
    other_participant_email = next((p for p in chat["participants"] if p != current_user["email"]), None)
    
    # === ОБРАБОТКА ТИПОВ ЧАТОВ (БОТЫ / ИЗБРАННОЕ / ГРУППЫ / ОБЫЧНЫЕ) ===
    is_bot_chat = chat_type == "bot"
    bot_id = chat.get("bot_id")
    contact_display_name = None
    
    if chat_type == "group":
        # Групповой чат
        chat_title = chat.get("group_name", "Группа")
        chat_avatar = chat.get("group_avatar", "/images/юзер.svg")
        other_user_data = None
    elif is_bot_chat and bot_id:
        # Импортируем список ботов
        from backend.routes.bots import AVAILABLE_BOTS
        bot = next((b for b in AVAILABLE_BOTS if b["bot_id"] == bot_id), None)
        if bot:
            chat_title = bot["name"]
            chat_avatar = bot["avatar"]
            other_user_data = None  # Для ботов нет данных пользователя
        else:
            chat_title = "Бот"
            chat_avatar = "/images/юзер.svg"
            other_user_data = None
    elif chat_type == "favorite":
        # Чат "Избранное" — личные сообщения самому себе
        other_user_data = None
        chat_title = "Избранное"
        # Аватарка из images/avatars с именем favorit.png (как в списке чатов)
        chat_avatar = "/images/avatars/favorit.png"
    else:
        # Обычная логика для пользователей
        other_user_data: Optional[Dict[str, Any]] = None
        other_user_data = None
        if other_participant_email:
            other_user_data = await users_collection.find_one(
                {"email": other_participant_email},
                {"username": 1, "full_name": 1, "profile_picture": 1, "_id": 0}
            )

        contact_display_name = contact_map.get(other_participant_email) if other_participant_email else None
        chat_title = contact_display_name or (other_user_data.get("full_name", other_user_data.get("username", "Неизвестный пользователь")) if other_user_data else "Приватный чат")
        chat_avatar = other_user_data.get("profile_picture", "/images/юзер.svg") if other_user_data else "/images/юзер.svg"
    # === КОНЕЦ ОБРАБОТКИ БОТОВ ===

    # ... (внутри функции get_chat_data)
    # ... (внутри функции get_chat_data) ...

    messages_data: List[Dict[str, Any]] = []
    for msg in chat.get("messages", []):
        if current_user["email"] not in msg.get("deleted_for_users", []):
            msg_copy = msg.copy()
            
            # === 1. ИСПРАВЛЕНИЕ для ObjectId (из прошлого раза) ===
            msg_copy["_id"] = str(msg.get("_id"))
            
            # === 2. ИСПРАВЛЕНИЕ для datetime (НОВАЯ ОШИБКА) ===
            # Этот блок конвертирует 'timestamp' в строку
            if isinstance(msg_copy.get("timestamp"), datetime):
                msg_copy["timestamp"] = msg_copy["timestamp"].isoformat() + "Z"
            
            # Этот блок конвертирует 'edited_at' в строку
            if isinstance(msg_copy.get("edited_at"), datetime):
                msg_copy["edited_at"] = msg_copy["edited_at"].isoformat() + "Z"
            # === КОНЕЦ ИСПРАВЛЕНИЙ ===

            msg_copy["read_by"] = msg.get("read_by", [])
            
            # Для групповых чатов добавляем информацию об отправителе
            if chat_type == "group":
                sender_email = msg.get("sender_id") or msg.get("sender_email")
                if sender_email:
                    sender_user = await users_collection.find_one(
                        {"email": sender_email},
                        {"username": 1, "full_name": 1, "profile_picture": 1}
                    )
                    if sender_user:
                        msg_copy["sender_name"] = sender_user.get("full_name") or sender_user.get("username") or sender_email
                        msg_copy["sender_avatar"] = sender_user.get("profile_picture") or "/images/юзер.svg"
                    else:
                        msg_copy["sender_name"] = sender_email
                        msg_copy["sender_avatar"] = "/images/юзер.svg"
            
            messages_data.append(msg_copy)
    
    # Получаем закрепленное сообщение
    pinned_message_id = chat.get("pinned_message_id")
    pinned_message = None
    if pinned_message_id:
        pinned_msg = next((msg for msg in chat.get("messages", []) if msg.get("_id") == pinned_message_id), None)
        if pinned_msg and current_user["email"] not in pinned_msg.get("deleted_for_users", []):
            pinned_message = pinned_msg.copy()
            pinned_message["_id"] = str(pinned_message["_id"])
            if isinstance(pinned_message.get("timestamp"), datetime):
                pinned_message["timestamp"] = pinned_message["timestamp"].isoformat() + "Z"
            if isinstance(pinned_message.get("edited_at"), datetime):
                pinned_message["edited_at"] = pinned_message["edited_at"].isoformat() + "Z"
            pinned_message["read_by"] = pinned_msg.get("read_by", [])
            
    # Получаем username собеседника для заголовка страницы
    interlocutor_username = None
    if other_user_data and not is_bot_chat and chat_type != "favorite":
        interlocutor_username = other_user_data.get("username")
    
    # Теперь эта строка не будет вызывать ошибку
    return JSONResponse(content={
        "chat_id": str(chat["_id"]), 
        "chat_title": chat_title, 
        "chat_avatar": chat_avatar, 
        "contact_display_name": contact_display_name if not is_bot_chat and chat_type != "favorite" and chat_type != "group" else None,
        "messages": messages_data, 
        "current_user_email": current_user["email"], 
        "interlocutor_email": other_participant_email,
        "interlocutor_username": interlocutor_username,  # Username для заголовка страницы
        "is_group": is_group or chat_type == "group",
        "is_bot": is_bot_chat,  # Флаг для фронтенда
        "is_favorite": chat_type == "favorite",  # Новый флаг "Избранное"
        "bot_id": bot_id if is_bot_chat else None,  # ID бота для фронтенда
        "pinned_message": pinned_message,
        "pinned_message_id": str(pinned_message_id) if pinned_message_id else None,
        "group_name": chat.get("group_name") if chat_type == "group" else None,
        "group_owner": chat.get("owner") if chat_type == "group" else None,
        "participants": chat.get("participants", []) if chat_type == "group" else None
    })

# ===================================================================
# === get_chat_media - Получить медиа из чата =======================
# ===================================================================
@router.get("/api/chat/{chat_id}/media", summary="Получить медиа (фото и видео) из чата")
async def get_chat_media(chat_id: str, current_user: Annotated[Dict[str, Any], Depends(get_current_user)]):
    """Возвращает только фото и видео из чата для отображения в профиле"""
    chats_collection = db_module.get_chats_collection()
    try:
        chat_oid = ObjectId(chat_id)
    except Exception:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Неверный формат Chat ID.")
    
    chat: Optional[Dict[str, Any]] = await chats_collection.find_one({"_id": chat_oid})
    if not chat:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Чат не найден.")
    if current_user["email"] not in chat["participants"]:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="У вас нет доступа к этому чату.")
    
    media_items = []
    for msg in chat.get("messages", []):
        # Пропускаем удаленные сообщения
        if current_user["email"] in msg.get("deleted_for_users", []):
            continue
        
        # Берем только фото и видео
        msg_type = msg.get("type", "")
        if msg_type in ["image", "video"] and msg.get("file_url"):
            media_item = {
                "id": str(msg.get("_id")),
                "type": msg_type,
                "file_url": msg.get("file_url"),
                "filename": msg.get("filename"),
                "timestamp": msg.get("timestamp").isoformat() + "Z" if isinstance(msg.get("timestamp"), datetime) else str(msg.get("timestamp", ""))
            }
            media_items.append(media_item)
    
    # Сортируем по времени (новые сначала)
    media_items.sort(key=lambda x: x.get("timestamp", ""), reverse=True)
    
    return JSONResponse(content={
        "chat_id": str(chat["_id"]),
        "media": media_items
    })

# ===================================================================
# === get_chat_links - Получить ссылки из чата ======================
# ===================================================================
@router.get("/api/chat/{chat_id}/links", summary="Получить ссылки из чата")
async def get_chat_links(chat_id: str, current_user: Annotated[Dict[str, Any], Depends(get_current_user)]):
    """Возвращает ссылки из сообщений чата для отображения в профиле"""
    chats_collection = db_module.get_chats_collection()
    try:
        chat_oid = ObjectId(chat_id)
    except Exception:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Неверный формат Chat ID.")
    
    chat: Optional[Dict[str, Any]] = await chats_collection.find_one({"_id": chat_oid})
    if not chat:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Чат не найден.")
    if current_user["email"] not in chat["participants"]:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="У вас нет доступа к этому чату.")
    
    # Регулярное выражение для поиска URL
    url_pattern = re.compile(r'https?://[^\s<>"{}|\\^`\[\]]+', re.IGNORECASE)
    
    links = []
    for msg in chat.get("messages", []):
        if current_user["email"] in msg.get("deleted_for_users", []):
            continue
        
        content = msg.get("content", "")
        if content:
            # Ищем все URL в тексте сообщения
            found_urls = url_pattern.findall(content)
            for url in found_urls:
                # Извлекаем домен для title
                try:
                    parsed_url = urlparse(url)
                    title = parsed_url.netloc.replace('www.', '') if parsed_url.netloc else url
                except:
                    title = url
                
                link_item = {
                    "id": str(msg.get("_id")),
                    "url": url,
                    "title": title,  # Домен вместо "Ссылка"
                    "preview_image": msg.get("link_preview"),  # Используем сохраненное превью из сообщения
                    "timestamp": msg.get("timestamp").isoformat() + "Z" if isinstance(msg.get("timestamp"), datetime) else str(msg.get("timestamp", ""))
                }
                links.append(link_item)
    
    # Сортируем по времени (новые сначала)
    links.sort(key=lambda x: x.get("timestamp", ""), reverse=True)
    
    return JSONResponse(content={
        "chat_id": str(chat["_id"]),
        "links": links
    })

# ===================================================================
# === get_chat_files - Получить файлы из чата =======================
# ===================================================================
@router.get("/api/chat/{chat_id}/files", summary="Получить файлы из чата")
async def get_chat_files(chat_id: str, current_user: Annotated[Dict[str, Any], Depends(get_current_user)]):
    """Возвращает файлы (не медиа) из чата для отображения в профиле"""
    chats_collection = db_module.get_chats_collection()
    try:
        chat_oid = ObjectId(chat_id)
    except Exception:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Неверный формат Chat ID.")
    
    chat: Optional[Dict[str, Any]] = await chats_collection.find_one({"_id": chat_oid})
    if not chat:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Чат не найден.")
    if current_user["email"] not in chat["participants"]:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="У вас нет доступа к этому чату.")
    
    files = []
    for msg in chat.get("messages", []):
        if current_user["email"] in msg.get("deleted_for_users", []):
            continue
        
        # Берем только файлы (не изображения и не видео)
        msg_type = msg.get("type", "")
        if msg_type == "file" and msg.get("file_url"):
            file_path = UPLOAD_DIR / Path(msg.get("file_url")).name
            file_size = 0
            if file_path.exists():
                file_size = os.path.getsize(file_path)
            
            file_item = {
                "id": str(msg.get("_id")),
                "file_url": msg.get("file_url"),
                "filename": msg.get("filename"),
                "size": file_size,
                "timestamp": msg.get("timestamp").isoformat() + "Z" if isinstance(msg.get("timestamp"), datetime) else str(msg.get("timestamp", ""))
            }
            files.append(file_item)
    
    # Сортируем по времени (новые сначала)
    files.sort(key=lambda x: x.get("timestamp", ""), reverse=True)
    
    return JSONResponse(content={
        "chat_id": str(chat["_id"]),
        "files": files
    })

# ===================================================================
# === get_chat_voice - Получить голосовые сообщения из чата =========
# ===================================================================
@router.get("/api/chat/{chat_id}/voice", summary="Получить голосовые сообщения из чата")
async def get_chat_voice(chat_id: str, current_user: Annotated[Dict[str, Any], Depends(get_current_user)]):
    """Возвращает голосовые сообщения из чата для отображения в профиле"""
    chats_collection = db_module.get_chats_collection()
    try:
        chat_oid = ObjectId(chat_id)
    except Exception:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Неверный формат Chat ID.")
    
    chat: Optional[Dict[str, Any]] = await chats_collection.find_one({"_id": chat_oid})
    if not chat:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Чат не найден.")
    if current_user["email"] not in chat["participants"]:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="У вас нет доступа к этому чату.")
    
    voice_items = []
    for msg in chat.get("messages", []):
        if current_user["email"] in msg.get("deleted_for_users", []):
            continue
        
        # Берем только голосовые сообщения
        msg_type = msg.get("type", "")
        if msg_type == "audio" and msg.get("file_url"):
            voice_item = {
                "id": str(msg.get("_id")),
                "file_url": msg.get("file_url"),
                "duration": msg.get("duration", 0),
                "timestamp": msg.get("timestamp").isoformat() + "Z" if isinstance(msg.get("timestamp"), datetime) else str(msg.get("timestamp", ""))
            }
            voice_items.append(voice_item)
    
    # Сортируем по времени (новые сначала)
    voice_items.sort(key=lambda x: x.get("timestamp", ""), reverse=True)
    
    return JSONResponse(content={
        "chat_id": str(chat["_id"]),
        "voice": voice_items
    })

# ===================================================================
# === КОНЕЦ БЛОКА ===================================================
# ===================================================================


# ===================================================================
# === send_message (Без изменений) ==================================
# ===================================================================
@router.post("/api/send_message/{chat_id}", summary="Отправить сообщение в чат")
async def send_message(
    chat_id: str,
    message_content: Annotated[Optional[str], Form()] = None,
    file: Annotated[Optional[UploadFile], File()] = None,
    reply_to_id: Annotated[Optional[str], Form()] = None,
    current_user: Annotated[Dict[str, Any], Depends(get_current_user)] = None
):
    chats_collection = db_module.get_chats_collection()
    if not message_content and not file:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Необходимо отправить либо текст, либо файл.")
    try:
        chat_oid = ObjectId(chat_id)
    except Exception:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Неверный формат Chat ID.")
    chat: Optional[Dict[str, Any]] = await chats_collection.find_one({"_id": chat_oid})
    if not chat:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Чат не найден.")
    if current_user["email"] not in chat["participants"]:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="У вас нет доступа к этому чату.")

    # Обработка reply_to
    reply_to_data = None
    if reply_to_id:
        try:
            reply_oid = ObjectId(reply_to_id)
            # Находим сообщение, на которое отвечаем
            for msg in chat.get("messages", []):
                if msg.get("_id") == reply_oid:
                    reply_to_data = {
                        "_id": str(msg.get("_id")),
                        "sender_id": msg.get("sender_id"),
                        "content": msg.get("content") or msg.get("filename") or "",
                        "type": msg.get("type", "text")
                    }
                    break
        except Exception:
            pass  # Игнорируем неверный reply_to_id

    new_message = {
        "_id": ObjectId(), 
        "sender_id": current_user["email"],
        "content": message_content,
        "timestamp": datetime.utcnow(),
        "type": "text",
        "file_url": None,
        "filename": None,
        "deleted_for_users": [],
        "read_by": [],
        "reply_to": reply_to_data,
        "link_preview": None  # URL превью изображения для ссылок
    }
    
    # --- (Логика сохранения файла - без изменений) ---
    if file:
        file_extension = Path(file.filename).suffix
        unique_filename = f"{uuid.uuid4()}{file_extension}"
        file_path = UPLOAD_DIR / unique_filename
        with file_path.open("wb") as buffer:
            shutil.copyfileobj(file.file, buffer)
        mime_type, _ = guess_type(str(file_path))
        is_image = mime_type and mime_type.startswith("image")
        is_video = mime_type and mime_type.startswith("video")
        if is_image: new_message["type"] = "image"
        elif is_video: new_message["type"] = "video"
        else: new_message["type"] = "file"
        new_message["file_url"] = f"/static/uploads/{unique_filename}"
        new_message["filename"] = file.filename
    if new_message["content"] is None:
        new_message["content"] = ""
    # --- (Конец логики файла) ---
    
    # --- Извлечение превью для ссылок ---
    if message_content and not file:
        url_pattern = re.compile(r'https?://[^\s<>"{}|\\^`\[\]]+', re.IGNORECASE)
        found_urls = url_pattern.findall(message_content)
        if found_urls:
            # Берем первую найденную ссылку
            first_url = found_urls[0]
            # Пытаемся получить превью (с таймаутом 3 секунды)
            try:
                preview_image = await asyncio.wait_for(extract_link_preview(first_url), timeout=3.0)
                if preview_image:
                    new_message["link_preview"] = preview_image
            except (asyncio.TimeoutError, Exception):
                # Если не успели или ошибка, извлекаем в фоне после сохранения
                pass

    update_unread_ops = {}
    other_participants = []
    for p_email in chat.get("participants", []):
        if p_email != current_user["email"]:
            other_participants.append(p_email)
            update_unread_ops[f"unread_count.{p_email}"] = 1
    
    # Сохраняем сообщение
    update_query = {"$push": {"messages": new_message}, "$set": {"last_message_at": new_message["timestamp"]}}
    if update_unread_ops:
        update_query["$inc"] = update_unread_ops
        
    await chats_collection.update_one({"_id": chat_oid}, update_query)
    
    # Если превью не было получено, пытаемся извлечь в фоне
    if message_content and not file and not new_message.get("link_preview"):
        url_pattern = re.compile(r'https?://[^\s<>"{}|\\^`\[\]]+', re.IGNORECASE)
        found_urls = url_pattern.findall(message_content)
        if found_urls:
            first_url = found_urls[0]
            # Запускаем фоновую задачу для извлечения превью
            asyncio.create_task(extract_link_preview_async(first_url, chat_oid, new_message["_id"]))

    update_unread_ops = {}
    other_participants = []
    for p_email in chat.get("participants", []):
        if p_email != current_user["email"]:
            other_participants.append(p_email)
            update_unread_ops[f"unread_count.{p_email}"] = 1
    
    # ===================================================================

    new_message_for_response = new_message.copy()
    new_message_for_response["_id"] = str(new_message_for_response["_id"])
    new_message_for_response["timestamp"] = new_message_for_response["timestamp"].isoformat() + "Z"
    new_message_for_response["chat_id"] = chat_id
    
    participants = chat.get("participants", [])
    await manager.broadcast_to_participants(participants, new_message_for_response)
    
    updated_chat = await chats_collection.find_one({"_id": chat_oid}, {"unread_count": 1})
    unread_counts = updated_chat.get("unread_count", {})
    
    tasks = []
    for email in other_participants:
        tasks.append(
            manager.send_to_user(email, {
                "type": "unread_count_update",
                "chat_id": chat_id,
                "count": unread_counts.get(email, 1)
            })
        )
    if tasks:
        await asyncio.gather(*tasks)
    
    # === ОБРАБОТКА БОТОВ ===
    # Если это чат с ботом и отправлено текстовое сообщение, получаем ответ от бота
    if chat.get("chat_type") == "bot" and message_content and not file:
        bot_id = chat.get("bot_id")
        if bot_id:
            # Импортируем функцию для обработки сообщения боту
            from backend.routes.bots import process_bot_message
            # Запускаем в фоне, чтобы не блокировать ответ
            asyncio.create_task(
                process_bot_message(bot_id, message_content, chat_id, current_user["email"])
            )
    # === КОНЕЦ ОБРАБОТКИ БОТОВ ===
    
    return JSONResponse(content={"message_data": new_message_for_response})
# ===================================================================
# === КОНЕЦ БЛОКА ===================================================
# ===================================================================

@router.post("/api/upload_audio/{chat_id}", summary="Загрузить голосовое сообщение")
async def upload_audio_message(
    chat_id: str,
    file: Annotated[UploadFile, File()],
    duration: Annotated[Optional[float], Form()] = None,
    current_user: Annotated[Dict[str, Any], Depends(get_current_user)] = None
):
    """
    Принимает аудиофайл с клиента (например webm/ogg), конвертирует в mp3,
    сохраняет и создает сообщение типа 'audio' с длительностью.
    """
    chats_collection = db_module.get_chats_collection()
    try:
        chat_oid = ObjectId(chat_id)
    except Exception as e:
        print(f"Ошибка парсинга chat_id: {e}")
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Неверный формат Chat ID.")
    
    chat: Optional[Dict[str, Any]] = await chats_collection.find_one({"_id": chat_oid})
    if not chat:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Чат не найден.")
    if current_user["email"] not in chat["participants"]:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Нет доступа к чату.")

    # 1) Сохраняем входной файл во временный путь
    tmp_in_path = None
    unique_name = None
    output_path = None
    
    try:
        # Проверяем, что файл был передан
        if not file:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Файл не был передан.")
        
        # Проверяем размер файла до загрузки
        file.file.seek(0, 2)  # Переходим в конец файла
        file_size_check = file.file.tell()
        file.file.seek(0)  # Возвращаемся в начало
        
        if file_size_check == 0:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Загруженный файл пуст.")
        
        # Определяем расширение файла
        file_ext = Path(file.filename or "audio.webm").suffix
        if not file_ext or file_ext not in [".webm", ".ogg", ".wav", ".mp3", ".m4a"]:
            file_ext = ".webm"
        
        # Создаем временный файл
        tmp_in = tempfile.NamedTemporaryFile(delete=False, suffix=file_ext)
        tmp_in_path = Path(tmp_in.name)
        
        # Записываем данные в файл
        try:
            file.file.seek(0)  # Убеждаемся, что мы в начале файла
            shutil.copyfileobj(file.file, tmp_in)
            tmp_in.flush()  # Принудительно записываем буфер
            os.fsync(tmp_in.fileno())  # Синхронизируем с диском
        except Exception as e:
            tmp_in.close()
            if tmp_in_path.exists():
                tmp_in_path.unlink(missing_ok=True)
            raise RuntimeError(f"Ошибка записи файла: {e}")
        
        # Закрываем файл, чтобы убедиться, что все данные записаны
        tmp_in.close()
        
        # Проверяем, что файл создан и не пустой
        if not tmp_in_path.exists():
            raise RuntimeError(f"Временный файл не был создан: {tmp_in_path}")
        
        file_size = tmp_in_path.stat().st_size
        if file_size == 0:
            raise RuntimeError("Загруженный файл пуст")
        
        print(f"Временный файл создан: {tmp_in_path}, размер: {file_size} байт")
        
        # 2) Пробуем конвертировать в mp3, если ffmpeg доступен
        # Если ffmpeg недоступен, сохраняем файл как есть
        unique_name = None
        output_path = None
        
        # Проверяем, доступен ли ffmpeg
        ffmpeg_exe = _find_ffmpeg()
        ffmpeg_available = False
        
        if ffmpeg_exe and ffmpeg_exe != "ffmpeg":
            # Если найден полный путь, проверяем существование
            ffmpeg_available = os.path.exists(ffmpeg_exe)
        else:
            # Если просто "ffmpeg", проверяем через which
            ffmpeg_available = shutil.which("ffmpeg") is not None
        
        if ffmpeg_available:
            try:
                # Конвертируем в mp3
                unique_name = f"{uuid.uuid4()}.mp3"
                output_path = UPLOAD_DIR / unique_name
                output_path.parent.mkdir(parents=True, exist_ok=True)
                
                print(f"Начинаем конвертацию в: {output_path} (используя {ffmpeg_exe})")
                _run_ffmpeg_convert(tmp_in_path, output_path)
                
                # Проверяем, что выходной файл создан и не пустой
                if not output_path.exists():
                    raise RuntimeError(f"Выходной файл не был создан: {output_path}")
                
                output_size = output_path.stat().st_size
                if output_size == 0:
                    raise RuntimeError("Выходной файл пуст после конвертации")
                
                print(f"Конвертация завершена успешно, размер выходного файла: {output_size} байт")
            except Exception as conv_error:
                # Если конвертация не удалась, сохраняем оригинал
                print(f"Ошибка конвертации: {conv_error}, сохраняем оригинальный файл")
                ffmpeg_available = False
        
        if not ffmpeg_available or not output_path or not output_path.exists():
            # Сохраняем оригинальный файл
            print("Сохраняем оригинальный файл без конвертации")
            file_ext = tmp_in_path.suffix or ".webm"
            unique_name = f"{uuid.uuid4()}{file_ext}"
            output_path = UPLOAD_DIR / unique_name
            output_path.parent.mkdir(parents=True, exist_ok=True)
            
            # Копируем оригинальный файл
            shutil.copy2(tmp_in_path, output_path)
            
            if not output_path.exists():
                raise RuntimeError(f"Не удалось скопировать файл: {output_path}")
            
            output_size = output_path.stat().st_size
            print(f"Файл сохранен без конвертации, размер: {output_size} байт")
        
    except HTTPException:
        # Пробрасываем HTTP исключения как есть
        raise
    except Exception as e:
        print(f"Ошибка обработки аудио: {type(e).__name__}: {e}")
        import traceback
        traceback.print_exc()
        # Удаляем временный файл при ошибке
        if tmp_in_path and tmp_in_path.exists():
            try:
                tmp_in_path.unlink(missing_ok=True)
            except Exception:
                pass
        # Удаляем выходной файл при ошибке
        if output_path and output_path.exists():
            try:
                output_path.unlink(missing_ok=True)
            except Exception:
                pass
        raise HTTPException(status_code=500, detail=f"Ошибка обработки аудио: {str(e)}")
    finally:
        # Удаляем временный файл после обработки
        if tmp_in_path and tmp_in_path.exists():
            try:
                tmp_in_path.unlink(missing_ok=True)
            except Exception:
                pass

    # 3) Проверяем, что выходной файл был создан
    if not output_path or not output_path.exists():
        raise HTTPException(status_code=500, detail="Выходной аудио файл не был создан")
    
    # 4) Длительность: берем с клиента или пробуем определить через ffprobe
    seconds = 0.0
    if isinstance(duration, (int, float)) and float(duration) > 0:
        seconds = float(duration)
    if not seconds or seconds <= 0:
        seconds = _probe_duration_seconds(output_path)
    if not seconds or seconds <= 0:
        seconds = 1.0  # Минимальная длительность по умолчанию

    # 5) Создаем сообщение
    new_message = {
        "_id": ObjectId(),
        "sender_id": current_user["email"],
        "content": "",
        "timestamp": datetime.utcnow(),
        "type": "audio",
        "file_url": f"/static/uploads/{unique_name}",
        "filename": file.filename or unique_name,
        "audio_duration": seconds,
        "deleted_for_users": [],
        "read_by": []
    }

    # 5) Обновляем чат и непрочитанные
    update_unread_ops = {}
    other_participants = []
    for p_email in chat.get("participants", []):
        if p_email != current_user["email"]:
            other_participants.append(p_email)
            update_unread_ops[f"unread_count.{p_email}"] = 1

    update_query = {
        "$push": {"messages": new_message},
        "$set": {"last_message_at": new_message["timestamp"]}
    }
    if update_unread_ops:
        update_query["$inc"] = update_unread_ops
    await chats_collection.update_one({"_id": chat_oid}, update_query)

    # 6) Рассылаем по WS
    new_message_for_response = new_message.copy()
    new_message_for_response["_id"] = str(new_message_for_response["_id"])
    new_message_for_response["timestamp"] = new_message_for_response["timestamp"].isoformat() + "Z"
    new_message_for_response["chat_id"] = chat_id
    # Убеждаемся, что sender_email есть для правильного отображения
    if "sender_email" not in new_message_for_response:
        new_message_for_response["sender_email"] = new_message_for_response.get("sender_id", current_user["email"])
    await manager.broadcast_to_participants(chat.get("participants", []), new_message_for_response)

    # 7) Обновляем счетчики у участников
    updated_chat = await chats_collection.find_one({"_id": chat_oid}, {"unread_count": 1})
    unread_counts = updated_chat.get("unread_count", {})
    tasks = []
    for email in other_participants:
        tasks.append(
            manager.send_to_user(email, {
                "type": "unread_count_update",
                "chat_id": chat_id,
                "count": unread_counts.get(email, 1)
            })
        )
    if tasks:
        await asyncio.gather(*tasks)

    return JSONResponse(content={"message_data": new_message_for_response})


# ===================================================================
# === delete_message (Без изменений) ================================
# ===================================================================
@router.delete("/api/delete_message/{message_id}", summary="Удалить сообщение из чата")
async def delete_message(
    message_id: str,
    delete_body: DeleteMessageBody,
    current_user: Annotated[Dict[str, Any], Depends(get_current_user)]
):
    chats_collection = db_module.get_chats_collection()
    try:
        message_oid = ObjectId(message_id)
    except Exception:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Неверный формат ID сообщения.")
    
    chat = await chats_collection.find_one({"messages._id": message_oid})
    if not chat:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Сообщение или чат не найден.")
    if current_user["email"] not in chat["participants"]:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="У вас нет доступа к этому чату.")

    message_obj = next((msg for msg in chat.get("messages", []) if msg.get("_id") == message_oid), None)
    if not message_obj:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Сообщение не найдено.")
    
    is_sender = message_obj["sender_id"] == current_user["email"]
    chat_id = str(chat["_id"])
    participants = chat.get("participants", [])
    
    if delete_body.delete_for_all:
        if not is_sender:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Вы можете удалить для всех только свои сообщения.")
        
        if message_obj.get("file_url") and message_obj["file_url"].startswith("/static/uploads/"):
            file_path = UPLOAD_DIR / Path(message_obj["file_url"]).name
            if file_path.exists(): file_path.unlink()
        
        await chats_collection.update_one({"_id": chat["_id"]}, {"$pull": {"messages": {"_id": message_oid}}})
        
        updated_chat = await chats_collection.find_one({"_id": chat["_id"]})
        all_messages = updated_chat.get("messages", [])
        
        new_last_message = all_messages[-1] if all_messages else None
        new_last_content = "Нет сообщений"
        new_last_timestamp = updated_chat["created_at"]
        if new_last_message:
            msg_type = new_last_message.get("type") or "text"
            if msg_type == "audio":
                new_last_content = "Голосовое сообщение"
            elif msg_type == "image":
                new_last_content = "Фотография"
            elif msg_type == "video":
                new_last_content = "Видео"
            elif msg_type == "file":
                new_last_content = new_last_message.get("filename") or "Файл"
            else:
                new_last_content = new_last_message.get("content", "")
            new_last_timestamp = new_last_message["timestamp"]
            
        new_counts = {}
        for p_email in participants:
            count = 0
            for msg in all_messages:
                if msg.get("sender_id") != p_email and p_email not in msg.get("read_by", []):
                    count += 1
            new_counts[p_email] = count
        
        await chats_collection.update_one(
            {"_id": chat["_id"]}, 
            {"$set": {
                "last_message_at": new_last_timestamp,
                "unread_count": new_counts
            }}
        )

        delete_broadcast_data = {"type": "delete_message", "message_id": message_id, "chat_id": chat_id}
        await manager.broadcast_to_participants(participants, delete_broadcast_data)
        
        tasks = []
        for email in participants:
            current_last_message_status = None
            if new_last_message and new_last_message.get("sender_id") == email:
                read_by_others = any(p != email for p in new_last_message.get("read_by", []))
                current_last_message_status = "read" if read_by_others else "sent"
            
            tasks.append(
                manager.send_to_user(email, {
                    "type": "chat_list_update", 
                    "chat_id": chat_id, 
                    "last_message_content": new_last_content, 
                    "last_message_timestamp": new_last_timestamp.isoformat() + "Z",
                    "last_message_status": current_last_message_status
                })
            )
            
            tasks.append(
                manager.send_to_user(email, {
                    "type": "unread_count_update",
                    "chat_id": chat_id,
                    "count": new_counts.get(email, 0)
                })
            )
        if tasks:
            await asyncio.gather(*tasks)

        return JSONResponse(content={"status": "success", "message": "Сообщение удалено у всех."})
    
    else:
        await chats_collection.update_one(
            {"_id": chat["_id"], "messages._id": message_oid}, 
            {"$addToSet": {"messages.$.deleted_for_users": current_user["email"]}}
        )
        return JSONResponse(content={"status": "success", "message": "Сообщение удалено у вас."})

# ===================================================================
# === pin_message (НОВЫЙ) ===========================================
# ===================================================================
@router.post("/api/pin_message/{message_id}", summary="Закрепить/открепить сообщение в чате")
async def pin_message(
    message_id: str,
    current_user: Annotated[Dict[str, Any], Depends(get_current_user)]
):
    chats_collection = db_module.get_chats_collection()
    try:
        message_oid = ObjectId(message_id)
    except Exception:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Неверный формат ID сообщения.")
    
    chat = await chats_collection.find_one({"messages._id": message_oid})
    if not chat:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Сообщение или чат не найдено.")
    if current_user["email"] not in chat["participants"]:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="У вас нет доступа к этому чату.")

    message_obj = next((msg for msg in chat.get("messages", []) if msg.get("_id") == message_oid), None)
    if not message_obj:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Сообщение не найдено.")
    
    chat_id = str(chat["_id"])
    participants = chat.get("participants", [])
    current_pinned = chat.get("pinned_message_id")
    
    # Если сообщение уже закреплено, открепляем его
    if current_pinned == message_oid:
        await chats_collection.update_one(
            {"_id": chat["_id"]},
            {"$unset": {"pinned_message_id": ""}}
        )
        action = "unpinned"
        pinned_message_id = None
    else:
        # Закрепляем новое сообщение
        await chats_collection.update_one(
            {"_id": chat["_id"]},
            {"$set": {"pinned_message_id": message_oid}}
        )
        action = "pinned"
        pinned_message_id = message_id
    
    # Отправляем уведомление всем участникам
    pin_broadcast_data = {
        "type": "pin_message",
        "chat_id": chat_id,
        "message_id": message_id,
        "action": action,
        "pinned_message_id": pinned_message_id
    }
    await manager.broadcast_to_participants(participants, pin_broadcast_data)
    
    return JSONResponse(content={
        "status": "success",
        "message": f"Сообщение {'закреплено' if action == 'pinned' else 'откреплено'}.",
        "action": action,
        "pinned_message_id": pinned_message_id
    })

# ===================================================================
# === КОНЕЦ БЛОКА ===================================================
# ===================================================================


# --- (clear_chat и delete_chat - БЕЗ ИЗМЕНЕНИЙ) ---
@router.delete("/api/clear_chat/{chat_id}", summary="Очистить историю чата")
async def clear_chat(chat_id: str, request: Request, current_user: Annotated[Dict[str, Any], Depends(get_current_user)]):
    chats_collection = db_module.get_chats_collection()
    try: chat_oid = ObjectId(chat_id)
    except Exception: raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Неверный Chat ID")
    chat = await chats_collection.find_one({"_id": chat_oid})
    if not chat: raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Чат не найден")
    if current_user["email"] not in chat["participants"]: raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Нет доступа к чату")
    body = await request.json()
    delete_for_all = body.get("delete_for_all", False)
    if delete_for_all:
        for msg in chat.get("messages", []):
            file_url = msg.get("file_url")
            if file_url and file_url.startswith("/static/uploads/"):
                file_path = UPLOAD_DIR / Path(file_url).name
                if file_path.exists(): file_path.unlink()
        await chats_collection.update_one({"_id": chat_oid}, {"$set": {"messages": [], "last_message_at": datetime.utcnow(), "unread_count": {}}})
        return JSONResponse({"status": "success", "message": "Чат очищен у всех"})
    else:
        hidden_for = set(chat.get("hidden_for", []))
        hidden_for.add(current_user["email"])
        await chats_collection.update_one({"_id": chat_oid}, {"$set": {"hidden_for": list(hidden_for)}})
        return JSONResponse({"status": "success", "message": "Чат скрыт у вас"})

@router.delete("/api/delete_chat/{chat_id}", summary="Удалить чат")
async def delete_chat(chat_id: str, current_user: Annotated[Dict[str, Any], Depends(get_current_user)]):
    chats_collection = db_module.get_chats_collection()
    try: chat_oid = ObjectId(chat_id)
    except Exception: raise HTTPException(status_code=400, detail="Неверный Chat ID")
    chat = await chats_collection.find_one({"_id": chat_oid})
    if not chat: raise HTTPException(status_code=404, detail="Чат не найден")
    if current_user["email"] not in chat["participants"]: raise HTTPException(status_code=403, detail="Нет доступа к чату")
    if chat.get("chat_type") == "private":
        await chats_collection.delete_one({"_id": chat_oid})
        return {"status": "success", "message": "Чат удален у всех"}
    hidden_for = set(chat.get("hidden_for", []))
    hidden_for.add(current_user["email"])
    await chats_collection.update_one({"_id": chat_oid}, {"$set": {"hidden_for": list(hidden_for)}})
    return {"status": "success", "message": "Чат скрыт у вас"}

# ===================================================================
# === create_group (НОВЫЙ) =========================================
# ===================================================================
@router.post("/api/groups/create", summary="Создать новую группу")
async def create_group(
    name: Annotated[str, Form()],
    participant_emails: Annotated[List[str], Form()] = [],
    participant_usernames: Annotated[List[str], Form()] = [],
    avatar_file: Annotated[Optional[UploadFile], File()] = None,
    current_user: Annotated[Dict[str, Any], Depends(get_current_user)] = None
):
    """Создает новую группу с указанным названием, аватаром и участниками."""
    if current_user is None:
        from backend.dependencies import get_current_user
        current_user = await get_current_user()
    
    chats_collection = db_module.get_chats_collection()
    users_collection = db_module.get_users_collection()
    current_user_email = current_user["email"]
    
    # Собираем всех участников
    participants = [current_user_email]  # Создатель всегда участник
    
    # Добавляем участников по email
    for email in participant_emails:
        if email and email != current_user_email and email not in participants:
            # Проверяем, что пользователь существует
            user = await users_collection.find_one({"email": email})
            if user:
                participants.append(email)
    
    # Добавляем участников по username
    for username in participant_usernames:
        if username:
            user = await users_collection.find_one({"username": username})
            if user:
                email = user.get("email")
                if email and email != current_user_email and email not in participants:
                    participants.append(email)
    
    # Должно быть минимум 2 участника (создатель + хотя бы один)
    if len(participants) < 2:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Группа должна содержать минимум 2 участника (включая создателя)."
        )
    
    # Обрабатываем аватар
    group_avatar = "/images/юзер.svg"
    if avatar_file and avatar_file.filename:
        # Сохраняем файл
        file_ext = Path(avatar_file.filename).suffix
        unique_filename = f"{uuid.uuid4()}{file_ext}"
        file_path = UPLOAD_DIR / unique_filename
        
        with open(file_path, "wb") as buffer:
            shutil.copyfileobj(avatar_file.file, buffer)
        
        group_avatar = f"/static/uploads/{unique_filename}"
    
    # Создаем группу
    new_group_document = {
        "participants": participants,
        "messages": [],
        "created_at": datetime.utcnow(),
        "last_message_at": datetime.utcnow(),
        "chat_type": "group",
        "group_name": name,
        "group_avatar": group_avatar,
        "owner": current_user_email,
        "unread_count": {}
    }
    
    insert_result = await chats_collection.insert_one(new_group_document)
    chat_id = str(insert_result.inserted_id)
    
    return JSONResponse(content={
        "chat_id": chat_id,
        "group_name": name,
        "group_avatar": group_avatar,
        "participants": participants
    })

@router.get("/api/groups", summary="Получить список групп пользователя")
async def get_groups(
    current_user: Annotated[Dict[str, Any], Depends(get_current_user)]
):
    """Возвращает список всех групп, в которых участвует пользователь."""
    chats_collection = db_module.get_chats_collection()
    users_collection = db_module.get_users_collection()
    current_user_email = current_user["email"]
    
    # Находим все группы пользователя
    groups_raw = await chats_collection.find({
        "participants": current_user_email,
        "chat_type": "group"
    }).to_list(100)
    
    formatted_groups = []
    for group_doc in groups_raw:
        filtered_messages = [msg for msg in group_doc.get("messages", []) 
                           if current_user_email not in msg.get("deleted_for_users", [])]
        
        last_message = filtered_messages[-1] if filtered_messages else None
        
        if last_message:
            last_timestamp = last_message.get("timestamp") or group_doc.get("last_message_at")
        else:
            last_timestamp = group_doc.get("created_at", datetime.min)
        
        # Формируем превью последнего сообщения
        last_message_content = None
        if last_message:
            msg_type = last_message.get("type") or "text"
            if msg_type == "audio":
                last_message_content = "Голосовое сообщение"
            elif msg_type == "image":
                last_message_content = "Фотография"
            elif msg_type == "video":
                last_message_content = "Видео"
            elif msg_type == "file":
                last_message_content = last_message.get("filename") or "Файл"
            else:
                sender_email = last_message.get("sender_id") or last_message.get("sender_email")
                if sender_email == current_user_email:
                    last_message_content = last_message.get("content") or None
                else:
                    # Получаем имя отправителя
                    sender_user = await users_collection.find_one(
                        {"email": sender_email},
                        {"username": 1, "full_name": 1}
                    )
                    sender_name = "Неизвестный"
                    if sender_user:
                        sender_name = sender_user.get("full_name") or sender_user.get("username") or sender_email
                    last_message_content = f"{sender_name}: {last_message.get('content', '')}"
        
        # Подсчитываем количество участников
        participant_count = len(group_doc.get("participants", []))
        
        formatted_groups.append({
            "chat_id": str(group_doc["_id"]),
            "group_name": group_doc.get("group_name", "Группа"),
            "group_avatar": group_doc.get("group_avatar", "/images/юзер.svg"),
            "participant_count": participant_count,
            "last_message_content": last_message_content,
            "last_message_timestamp": last_message.isoformat() + "Z" if isinstance(last_message, datetime) else (last_timestamp.isoformat() + "Z" if isinstance(last_timestamp, datetime) else str(last_timestamp)),
            "unread_count": group_doc.get("unread_count", {}).get(current_user_email, 0),
            "owner": group_doc.get("owner"),
            "is_owner": group_doc.get("owner") == current_user_email
        })
    
    # Сортируем по времени последнего сообщения
    formatted_groups.sort(key=lambda x: x.get("last_message_timestamp", ""), reverse=True)
    
    return JSONResponse(content={"groups": formatted_groups})

# ===================================================================
# === edit_message (НОВЫЙ) =========================================
# ===================================================================
@router.put("/api/edit_message/{message_id}", summary="Редактировать сообщение")
async def edit_message(
    message_id: str,
    request: Request,
    current_user: Annotated[Dict[str, Any], Depends(get_current_user)]
):
    chats_collection = db_module.get_chats_collection()
    try:
        message_oid = ObjectId(message_id)
    except Exception:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Неверный формат ID сообщения.")
    
    body = await request.json()
    new_content = body.get("content", "").strip()
    if not new_content:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Содержимое сообщения не может быть пустым.")
    
    # Находим чат с этим сообщением
    chat = await chats_collection.find_one({"messages._id": message_oid})
    if not chat:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Сообщение или чат не найден.")
    
    if current_user["email"] not in chat["participants"]:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="У вас нет доступа к этому чату.")
    
    # Находим сообщение
    message_obj = None
    for msg in chat.get("messages", []):
        if msg.get("_id") == message_oid:
            message_obj = msg
            break
    
    if not message_obj:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Сообщение не найдено.")
    
    # Проверяем, что это сообщение пользователя
    if message_obj.get("sender_id") != current_user["email"]:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Вы можете редактировать только свои сообщения.")
    
    # Обновляем сообщение
    chat_id = str(chat["_id"])
    await chats_collection.update_one(
        {"_id": chat["_id"], "messages._id": message_oid},
        {
            "$set": {
                "messages.$.content": new_content,
                "messages.$.edited_at": datetime.utcnow()
            }
        }
    )
    
    # Обновляем last_message_at, если это было последнее сообщение
    updated_chat = await chats_collection.find_one({"_id": chat["_id"]})
    all_messages = updated_chat.get("messages", [])
    if all_messages and all_messages[-1].get("_id") == message_oid:
        await chats_collection.update_one(
            {"_id": chat["_id"]},
            {"$set": {"last_message_at": datetime.utcnow()}}
        )
    
    # Отправляем обновление через WebSocket
    participants = chat.get("participants", [])
    updated_message_data = message_obj.copy()
    updated_message_data["content"] = new_content
    updated_message_data["edited_at"] = datetime.utcnow()
    updated_message_data["_id"] = str(updated_message_data["_id"])
    updated_message_data["timestamp"] = updated_message_data["timestamp"].isoformat() + "Z" if isinstance(updated_message_data.get("timestamp"), datetime) else updated_message_data.get("timestamp")
    updated_message_data["edited_at"] = updated_message_data["edited_at"].isoformat() + "Z"
    updated_message_data["chat_id"] = chat_id
    updated_message_data["type"] = "message_edited"
    
    await manager.broadcast_to_participants(participants, updated_message_data)
    
    return JSONResponse(content={
        "status": "success",
        "message": "Сообщение отредактировано",
        "message_data": updated_message_data
    })
# ===================================================================
# === КОНЕЦ БЛОКА ===================================================
# ===================================================================
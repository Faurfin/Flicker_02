from fastapi import APIRouter, Depends, Form, HTTPException, status, Request, UploadFile, File
from fastapi.responses import JSONResponse
from typing import Annotated, Optional, Dict, Any, List
from datetime import datetime, timedelta
import shutil
import os
from bson import ObjectId
from pydantic import BaseModel

import backend.db.database as db_module
from backend.dependencies import get_current_user

UPLOAD_FOLDER = "images/avatars"
os.makedirs(UPLOAD_FOLDER, exist_ok=True)

router = APIRouter(
    tags=["Users"],
)
class BlockRequest(BaseModel):
    user_id: str   # email собеседника
    chat_id: str   # id чата (ObjectId в строке)

# --- Запросы контактов ---
class AddContactRequest(BaseModel):
    email: str
    first_name: str
    last_name: Optional[str] = None
def _normalize_contact_email(raw_email: Optional[str]) -> str:
    """
    Relaxed email validator: we allow short aliases like 'i@i' that exist in test data,
    but still require the '@' symbol and non-empty parts around it.
    """
    email = (raw_email or "").strip().lower()
    if "@" not in email:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Укажите корректную почту контакта.")
    local, domain, *_ = email.split("@") + [""]
    if not local or not domain:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Укажите корректную почту контакта.")
    return email



@router.get("/api/contacts", summary="Список контактов текущего пользователя")
async def list_contacts(current_user: Annotated[Dict[str, Any], Depends(get_current_user)]):
    users_collection = db_module.get_users_collection()

    user_doc: Optional[Dict[str, Any]] = await users_collection.find_one(
        {"email": current_user["email"]},
        {"contacts": 1}
    )
    contacts_raw: List[Dict[str, Any]] = user_doc.get("contacts", []) if user_doc else []

    enriched_contacts: List[Dict[str, Any]] = []
    for contact in contacts_raw:
        contact_email = contact.get("email")
        if not contact_email:
            continue

        contact_name = (
            contact.get("display_name")
            or " ".join(
                part for part in [contact.get("first_name"), contact.get("last_name")] if part
            ).strip()
        )

        target_user = await users_collection.find_one(
            {"email": contact_email},
            {"username": 1, "full_name": 1, "profile_picture": 1, "last_seen": 1, "_id": 0}
        )

        # Определяем статус онлайн на основе last_seen
        is_online = False
        last_seen = None
        if target_user:
            last_seen_data = target_user.get("last_seen")
            if last_seen_data and isinstance(last_seen_data, datetime):
                last_seen = last_seen_data.isoformat() + "Z"
                online_threshold = datetime.utcnow() - timedelta(minutes=5)
                if last_seen_data > online_threshold:
                    is_online = True

        enriched_contacts.append({
            "email": contact_email,
            "display_name": contact_name or (target_user.get("full_name") if target_user else None) or contact_email,
            "first_name": contact.get("first_name"),
            "last_name": contact.get("last_name"),
            "username": target_user.get("username") if target_user else None,
            "full_name": target_user.get("full_name") if target_user else None,
            "profile_picture": (target_user.get("profile_picture") if target_user else None) or "/images/юзер.svg",
            "found": bool(target_user),
            "is_online": is_online,
            "last_seen": last_seen,
            "is_favorite": contact.get("is_favorite", False)
        })

    return {
        "contacts": enriched_contacts,
        "count": len(enriched_contacts)
    }


@router.post("/api/contacts", summary="Добавить пользователя в контакты")
async def add_contact(
    request: Request,
    current_user: Annotated[Dict[str, Any], Depends(get_current_user)] = None
):
    users_collection = db_module.get_users_collection()
    user_email = current_user["email"]

    payload_email: Optional[str] = None
    payload_first_name: Optional[str] = None
    payload_last_name: Optional[str] = None

    # Поддержка JSON, form-data и fallback на сырой body
    body: Dict[str, Any] = {}
    raw_body = await request.body()
    content_type = request.headers.get("content-type", "")

    if raw_body:
        # Сначала пытаемся как JSON независимо от content-type
        try:
            body = await request.json()
        except Exception:
            body = {}

    if not body:
        # Если JSON не прочитался — пробуем form-data
        try:
            form = await request.form()
            body = dict(form)
        except Exception:
            body = {}

    payload_email = (body.get("email") or body.get("contact_email") or "").strip()
    payload_first_name = (body.get("first_name") or body.get("firstName") or body.get("name") or "").strip()
    raw_last = body.get("last_name") or body.get("lastName") or ""
    payload_last_name = raw_last.strip() if raw_last else None

    # Валидация email (разрешаем короткие адреса вида i@i)
    payload_email = _normalize_contact_email(payload_email)
    if not payload_first_name or not payload_first_name.strip():
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Имя обязательно.")

    payload_email = payload_email.lower().strip()
    payload_first_name = payload_first_name.strip()
    payload_last_name = payload_last_name.strip() if payload_last_name else None

    if payload_email.lower() == user_email.lower():
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Нельзя добавить себя в контакты.")

    target_user: Optional[Dict[str, Any]] = await users_collection.find_one(
        {"email": payload_email},
        {"username": 1, "full_name": 1, "profile_picture": 1}
    )
    if not target_user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Пользователя нет в Figma")

    display_name = f"{payload_first_name} {payload_last_name}".strip() if payload_last_name else payload_first_name

    # Проверяем, существует ли контакт
    existing_contact = await users_collection.find_one(
        {"email": user_email, "contacts.email": payload_email},
        {"_id": 1, "contacts.$": 1}
    )
    
    is_update = False
    if existing_contact:
        # Контакт уже существует - обновляем имя
        is_update = True
        await users_collection.update_one(
            {"email": user_email, "contacts.email": payload_email},
            {
                "$set": {
                    "contacts.$.first_name": payload_first_name,
                    "contacts.$.last_name": payload_last_name,
                    "contacts.$.display_name": display_name
                }
            }
        )
    else:
        # Контакт не существует - добавляем новый
        await users_collection.update_one(
            {"email": user_email},
            {
                "$addToSet": {
                    "contacts": {
                        "email": payload_email,
                        "first_name": payload_first_name,
                        "last_name": payload_last_name,
                        "display_name": display_name
                    }
                }
            }
        )

    return {
        "message": "Контакт обновлен" if is_update else "Контакт добавлен",
        "contact": {
            "email": payload_email,
            "display_name": display_name,
            "profile_picture": target_user.get("profile_picture") or "/images/юзер.svg",
            "username": target_user.get("username"),
            "full_name": target_user.get("full_name")
        }
    }


@router.get("/api/users/search", summary="Поиск пользователей по имени, username или email")
async def search_users(
    request: Request,
    query: str,
    current_user: Annotated[Dict[str, Any], Depends(get_current_user)],
):
    """
    Глобальный поиск по ВСЕМ пользователям (кроме текущего)
    по полям: username, email, full_name (регистронезависимо).
    """
    if not query or len(query.strip()) < 1:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Поисковый запрос не может быть пустым.",
        )

    users_collection = db_module.get_users_collection()
    search_term = query.strip()

    found_users: List[Dict[str, Any]] = await users_collection.find(
        {
            "$and": [
                {
                    "$or": [
                        {"username": {"$regex": search_term, "$options": "i"}},
                        {"email": {"$regex": search_term, "$options": "i"}},
                        {"full_name": {"$regex": search_term, "$options": "i"}},
                    ]
                },
                {"email": {"$ne": current_user["email"]}},
            ]
        },
        {
            "username": 1,
            "email": 1,
            "full_name": 1,
            "profile_picture": 1,
            "_id": 0,
        },
    ).to_list(100)

    results = [
        {
            "username": user.get("username"),
            "email": user.get("email"),
            "full_name": user.get("full_name", user.get("username")),
            "profile_picture": user.get("profile_picture"),
        }
        for user in found_users
    ]

    return {"users": results}


@router.get("/users/me")
async def read_users_me(current_user: Annotated[Dict[str, Any], Depends(get_current_user)]):
    return {"message": "Вы авторизованы!", "user": current_user["email"], "username": current_user["username"]}


@router.get("/api/user_status")
async def get_user_status(email: str):
    users_collection = db_module.get_users_collection()

    user_data: Optional[Dict[str, Any]] = await users_collection.find_one({"email": email}, {"last_seen": 1})
    if not user_data:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Пользователь не найден.")

    last_seen = user_data.get("last_seen")

    is_online = False
    if last_seen and isinstance(last_seen, datetime):
        online_threshold = datetime.utcnow() - timedelta(minutes=5)
        if last_seen > online_threshold:
            is_online = True

    return JSONResponse(content={"is_online": is_online})


# --- Обновление профиля ---
@router.post("/api/profile/update")
async def update_user_profile(
    current_user: Annotated[Dict[str, Any], Depends(get_current_user)],
    first_name: Optional[str] = None,
    last_name: Optional[str] = None,
    language: Optional[str] = None,
    about: Optional[str] = None,
    profile_picture: Optional[UploadFile] = File(None)
):
    users_collection = db_module.get_users_collection()
    user_email = current_user["email"]

    update_fields: Dict[str, Any] = {}
    if first_name is not None:
        update_fields["first_name"] = first_name
    if last_name is not None:
        update_fields["last_name"] = last_name
    if language is not None:
        update_fields["language"] = language
    if about is not None:
        update_fields["about"] = about

    if profile_picture and profile_picture.filename:
        file_extension = os.path.splitext(profile_picture.filename)[1]
        filename = f"{user_email.replace('@', '_').replace('.', '_')}_{datetime.now().strftime('%Y%m%d%H%M%S')}{file_extension}"
        file_path = os.path.join(UPLOAD_FOLDER, filename)

        try:
            existing_user: Optional[Dict[str, Any]] = await users_collection.find_one({"email": user_email})
            if existing_user and existing_user.get("profile_picture"):
                old_picture_path = os.path.join("FLICKER_CHATS", existing_user["profile_picture"].lstrip('/'))
                if os.path.exists(old_picture_path) and old_picture_path != os.path.join("FLICKER_CHATS", "images/юзер.svg"):
                    os.remove(old_picture_path)

            with open(file_path, "wb") as buffer:
                shutil.copyfileobj(profile_picture.file, buffer)
            profile_picture_url = f"/{UPLOAD_FOLDER}/{filename}"
            update_fields["profile_picture"] = profile_picture_url
        except Exception:
            raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="Ошибка при загрузке файла.")

    if "first_name" in update_fields or "last_name" in update_fields:
        existing_user: Optional[Dict[str, Any]] = await users_collection.find_one({"email": user_email})

        current_first_name = update_fields.get("first_name", existing_user.get("first_name", ""))
        current_last_name = update_fields.get("last_name", existing_user.get("last_name", ""))

        if current_first_name and current_last_name:
            update_fields["full_name"] = f"{current_first_name} {current_last_name}"
        elif current_first_name:
            update_fields["full_name"] = current_first_name
        elif current_last_name:
            update_fields["full_name"] = current_last_name
        else:
            update_fields["full_name"] = existing_user.get("username", "")

    if update_fields:
        await users_collection.update_one(
            {"email": user_email},
            {"$set": update_fields}
        )
        return {
            "message": "Профиль успешно обновлен.",
            "avatar_url": update_fields.get("profile_picture"),
            "user_email": user_email
        }
    else:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Нет данных для обновления.")


# --- Публичный профиль ---
@router.get("/api/user_profile")
async def get_user_profile_by_email(
    email: str,
    current_user: Annotated[Dict[str, Any], Depends(get_current_user)]
):
    users_collection = db_module.get_users_collection()

    user_data: Optional[Dict[str, Any]] = await users_collection.find_one({"email": email}, {
        "username": 1,
        "email": 1,
        "full_name": 1,
        "first_name": 1,
        "last_name": 1,
        "language": 1,
        "about": 1,
        "profile_picture": 1,
        "phone": 1,
        "last_seen": 1,
        "_id": 0
    })

    if not user_data:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Пользователь не найден.")

    if not user_data.get("full_name"):
        user_data["full_name"] = user_data.get("username", "")

    # Вычисляем is_online на основе last_seen
    last_seen = user_data.get("last_seen")
    is_online = False
    if last_seen and isinstance(last_seen, datetime):
        online_threshold = datetime.utcnow() - timedelta(minutes=5)
        if last_seen > online_threshold:
            is_online = True
    
    user_data["is_online"] = is_online

    return user_data


# --- Блокировка ---
@router.post("/api/block_user")
async def block_user(
    data: BlockRequest,
    current_user: Annotated[Dict[str, Any], Depends(get_current_user)]
):
    chats_collection = db_module.get_chats_collection()
    user_email = current_user["email"]

    try:
        chat_obj_id = ObjectId(data.chat_id)
    except Exception:
        raise HTTPException(status_code=400, detail="Неверный формат chat_id")

    chat = await chats_collection.find_one({"_id": chat_obj_id})
    if not chat:
        raise HTTPException(status_code=404, detail="Чат не найден.")

    users_in_chat = chat.get("users", [])

    # нормализуем участников в список строк
    normalized_users = []
    for u in users_in_chat:
        if isinstance(u, dict):
            # если в users лежат объекты
            if "email" in u:
                normalized_users.append(u["email"])
            elif "_id" in u:
                normalized_users.append(str(u["_id"]))
        else:
            # если просто email или ObjectId
            normalized_users.append(str(u))

    print("DEBUG normalized_users:", normalized_users)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        

    if str(data.user_id) not in normalized_users:
        raise HTTPException(status_code=404, detail=f"Пользователь {data.user_id} не состоит в чате.")

    block_entry = {"blocker": user_email, "blocked": data.user_id}
    await chats_collection.update_one(
        {"_id": chat_obj_id},
        {"$addToSet": {"blocked": block_entry}}
    )

    return {"message": f"Вы заблокировали {data.user_id} в чате."}

# --- Разблокировка ---
@router.post("/api/unblock_user")
async def unblock_user(
    data: BlockRequest,
    current_user: Annotated[Dict[str, Any], Depends(get_current_user)]
):
    chats_collection = db_module.get_chats_collection()
    user_email = current_user["email"]

    try:
        chat_obj_id = ObjectId(data.chat_id)
    except Exception:
        raise HTTPException(status_code=400, detail="Неверный формат chat_id")

    block_entry = {"blocker": user_email, "blocked": data.user_id}
    await chats_collection.update_one(
        {"_id": chat_obj_id},
        {"$pull": {"blocked": block_entry}}
    )
    return {"message": f"Вы разблокировали {data.user_id} в чате."}


# --- Проверка статуса ---
@router.post("/api/check_block_status")
async def check_block_status(
    data: BlockRequest,
    current_user: Annotated[Dict[str, Any], Depends(get_current_user)]
):
    chats_collection = db_module.get_chats_collection()
    user_email = current_user["email"]

    try:
        chat_obj_id = ObjectId(data.chat_id)
    except Exception:
        raise HTTPException(status_code=400, detail="Неверный формат chat_id")

    chat = await chats_collection.find_one({"_id": chat_obj_id}, {"blocked": 1})
    if not chat:
        raise HTTPException(status_code=404, detail="Чат не найден.")

    blocked_list = chat.get("blocked", [])

    user_view_blocked = any(b["blocker"] == user_email and b["blocked"] == data.user_id for b in blocked_list)
    other_view_blocked = any(b["blocker"] == data.user_id and b["blocked"] == user_email for b in blocked_list)

    return {
        "user_view_blocked": user_view_blocked,
        "other_view_blocked": other_view_blocked
    }


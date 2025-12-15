import os
from motor.motor_asyncio import AsyncIOMotorClient
from dotenv import load_dotenv

load_dotenv()

MONGODB_URL = "mongodb+srv://penigames:CUtbp0qkYWLiptl6@cluster1.ye9flnr.mongodb.net/?retryWrites=true&w=majority&appName=Cluster1"
DATABASE_NAME = "flicker_messenger_db"

client: AsyncIOMotorClient = None
db = None

async def connect_db():
    global client, db
    if client is None:
        client = AsyncIOMotorClient(MONGODB_URL)
        db = client[DATABASE_NAME]
        print("Connected to MongoDB!")

async def close_db():
    global client
    if client:
        client.close()
        client = None
        print("Disconnected from MongoDB.")

def get_users_collection():
    return db.users

def get_chats_collection():
    return db.chats
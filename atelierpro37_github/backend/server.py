from fastapi import FastAPI, APIRouter, HTTPException, Depends, File, UploadFile, Request, Response
from fastapi.responses import FileResponse
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field, EmailStr
from typing import List, Optional
import uuid
from datetime import datetime, timezone, timedelta
from jose import jwt, JWTError
from passlib.context import CryptContext
import aiofiles
import httpx
import random
import string

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# JWT Config
SECRET_KEY = os.environ.get('JWT_SECRET', 'phoneexpress37-secret-key-change-in-production')
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_DAYS = 7

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")

# Create the main app
app = FastAPI(title="Atelierpro37 API")

# Create routers
api_router = APIRouter(prefix="/api")
auth_router = APIRouter(prefix="/auth", tags=["Authentication"])
clients_router = APIRouter(prefix="/clients", tags=["Clients"])
devices_router = APIRouter(prefix="/devices", tags=["Devices"])
device_models_router = APIRouter(prefix="/device-models", tags=["Device Models"])
services_router = APIRouter(prefix="/services", tags=["Services"])
parts_router = APIRouter(prefix="/parts", tags=["Parts"])
products_router = APIRouter(prefix="/products", tags=["Products"])
tickets_router = APIRouter(prefix="/tickets", tags=["Tickets"])
messages_router = APIRouter(prefix="/messages", tags=["Messages"])
invoices_router = APIRouter(prefix="/invoices", tags=["Invoices"])
users_router = APIRouter(prefix="/users", tags=["Users"])
purchases_router = APIRouter(prefix="/purchases", tags=["Purchases"])

# ==================== ENUMS ====================
TICKET_STATUSES = ["new", "in_progress", "to_order", "waiting_delivery", "completed", "returned"]
PAYMENT_STATUSES = ["pending", "paid"]
USER_ROLES = ["agent", "superagent"]
PAYMENT_METHODS = ["cash", "card", "transfer", "check", "other"]

# ==================== MODELS ====================

# Auth Models
class UserCreate(BaseModel):
    email: EmailStr
    password: str
    full_name: str
    role: str = "agent"

class UserLogin(BaseModel):
    email: EmailStr
    password: str

class UserResponse(BaseModel):
    user_id: str
    email: str
    full_name: str
    role: str
    picture: Optional[str] = None
    is_active: bool = True

class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserResponse

# Client Models
class ClientBase(BaseModel):
    full_name: str
    phone: Optional[str] = None
    email: Optional[EmailStr] = None
    address: Optional[str] = None
    postal_code: Optional[str] = None
    city: Optional[str] = None
    country: Optional[str] = "France"

class ClientCreate(ClientBase):
    pass

class ClientResponse(ClientBase):
    client_id: str
    created_at: datetime

# Device Model Models
class DeviceModelBase(BaseModel):
    brand: str
    model_name: str
    category: str  # smartphone, tablet, laptop, other

class DeviceModelCreate(DeviceModelBase):
    pass

class DeviceModelResponse(DeviceModelBase):
    model_id: str
    created_at: datetime

# Service Models
class ServiceBase(BaseModel):
    name: str
    price_ttc: float
    duration_minutes: int
    compatible_models: List[str] = []  # list of model_ids

class ServiceCreate(ServiceBase):
    pass

class ServiceResponse(ServiceBase):
    service_id: str
    created_at: datetime

# Part Models (Spare Parts)
class PartBase(BaseModel):
    name: str
    supplier: Optional[str] = None
    cost_ht: float
    stock_qty: int = 0
    is_on_order: bool = False
    compatible_models: List[str] = []

class PartCreate(PartBase):
    pass

class PartResponse(PartBase):
    part_id: str
    created_at: datetime

# Product Models
class ProductBase(BaseModel):
    name: str
    price_ttc: float

class ProductCreate(ProductBase):
    pass

class ProductResponse(ProductBase):
    product_id: str
    created_at: datetime

# Ticket Line Models
class TicketServiceLine(BaseModel):
    service_id: str
    qty: int = 1
    price_ttc: Optional[float] = None
    discount: float = 0
    duration_minutes: Optional[int] = None

class TicketProductLine(BaseModel):
    product_id: str
    qty: int = 1
    price_ttc: Optional[float] = None

class TicketPartLine(BaseModel):
    part_id: str
    qty: int = 1
    cost_ht: Optional[float] = None

# Ticket Models
class TicketBase(BaseModel):
    client_id: Optional[str] = None
    device_model_id: Optional[str] = None
    device_imei: Optional[str] = None
    device_code: Optional[str] = None
    device_code_type: Optional[str] = None  # numeric, alpha, pattern
    status: str = "new"
    payment_status: str = "pending"
    assigned_agent_id: Optional[str] = None
    scheduled_start: Optional[datetime] = None
    scheduled_end: Optional[datetime] = None
    notes: Optional[str] = None
    service_lines: List[TicketServiceLine] = []
    product_lines: List[TicketProductLine] = []
    part_lines: List[TicketPartLine] = []
    total_ttc: float = 0.0
    signature: Optional[str] = None
    accessories: Optional[str] = None

class TicketCreate(TicketBase):
    pass

class TicketUpdate(BaseModel):
    client_id: Optional[str] = None
    device_model_id: Optional[str] = None
    device_imei: Optional[str] = None
    device_code: Optional[str] = None
    device_code_type: Optional[str] = None
    status: Optional[str] = None
    payment_status: Optional[str] = None
    assigned_agent_id: Optional[str] = None
    scheduled_start: Optional[datetime] = None
    scheduled_end: Optional[datetime] = None
    notes: Optional[str] = None
    service_lines: Optional[List[TicketServiceLine]] = None
    product_lines: Optional[List[TicketProductLine]] = None
    part_lines: Optional[List[TicketPartLine]] = None
    total_ttc: Optional[float] = None
    signature: Optional[str] = None
    accessories: Optional[str] = None

class TicketResponse(TicketBase):
    ticket_id: str
    ref: str
    created_at: datetime
    updated_at: datetime
    client: Optional[ClientResponse] = None
    device_model: Optional[DeviceModelResponse] = None
    assigned_agent: Optional[UserResponse] = None

# Message Models
class MessageBase(BaseModel):
    ticket_id: str
    content: str
    is_auto: bool = False

class MessageCreate(MessageBase):
    pass

class MessageResponse(MessageBase):
    message_id: str
    sent_at: datetime
    author_id: Optional[str] = None
    author_name: Optional[str] = None

# Invoice Models
class InvoiceResponse(BaseModel):
    invoice_id: str
    ticket_id: str
    invoice_number: str
    created_at: datetime
    total_ttc: float
    pdf_url: Optional[str] = None

# Purchase Models (Achat de matériel)
class PurchaseBase(BaseModel):
    designation: str  # Désignation du matériel
    supplier: Optional[str] = None  # Fournisseur
    amount: float  # Montant
    purchase_date: Optional[datetime] = None  # Date d'achat
    payment_method: str = "cash"  # Mode de paiement (cash, card, transfer, check, other)
    notes: Optional[str] = None  # Notes supplémentaires

class PurchaseCreate(PurchaseBase):
    pass

class PurchaseUpdate(BaseModel):
    designation: Optional[str] = None
    supplier: Optional[str] = None
    amount: Optional[float] = None
    purchase_date: Optional[datetime] = None
    payment_method: Optional[str] = None
    notes: Optional[str] = None

class PurchaseResponse(PurchaseBase):
    purchase_id: str
    receipt_photo_url: Optional[str] = None  # URL photo justificatif
    id_photo_url: Optional[str] = None  # URL photo pièce d'identité
    created_by: Optional[str] = None
    created_at: datetime

# ==================== AUTH HELPERS ====================

def create_access_token(data: dict):
    to_encode = data.copy()
    expire = datetime.now(timezone.utc) + timedelta(days=ACCESS_TOKEN_EXPIRE_DAYS)
    to_encode.update({"exp": expire})
    return jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)

def generate_ticket_ref():
    """Generate unique ticket reference like f792"""
    letters = random.choice(string.ascii_lowercase)
    numbers = ''.join(random.choices(string.digits, k=3))
    return f"{letters}{numbers}"

def normalize_user(user: dict) -> dict:
    """Normalize legacy user data to current schema"""
    if 'role' not in user:
        user['role'] = 'agent'
    if 'full_name' not in user and 'name' in user:
        user['full_name'] = user['name']
    if 'full_name' not in user:
        user['full_name'] = user.get('email', 'Unknown')
    if 'is_active' not in user:
        user['is_active'] = True
    return user

def normalize_client(client: dict) -> dict:
    """Normalize legacy client data to current schema"""
    # Handle old format with first_name/last_name
    if 'full_name' not in client:
        first_name = client.get('first_name', '')
        last_name = client.get('last_name', '')
        if first_name or last_name:
            client['full_name'] = f"{first_name} {last_name}".strip()
        elif 'name' in client:
            client['full_name'] = client['name']
        else:
            client['full_name'] = 'Client inconnu'
    return client

async def get_current_user(request: Request) -> UserResponse:
    token = request.cookies.get("session_token")
    if not token:
        auth_header = request.headers.get("Authorization")
        if auth_header and auth_header.startswith("Bearer "):
            token = auth_header[7:]
    
    if not token:
        raise HTTPException(status_code=401, detail="Not authenticated")
    
    # Check session token from Google OAuth
    session = await db.user_sessions.find_one({"session_token": token}, {"_id": 0})
    if session:
        expires_at = session.get("expires_at")
        if isinstance(expires_at, str):
            expires_at = datetime.fromisoformat(expires_at)
        if expires_at.tzinfo is None:
            expires_at = expires_at.replace(tzinfo=timezone.utc)
        if expires_at < datetime.now(timezone.utc):
            raise HTTPException(status_code=401, detail="Session expired")
        
        user = await db.users.find_one({"user_id": session["user_id"]}, {"_id": 0})
        if user:
            user = normalize_user(user)
            return UserResponse(**{k: v for k, v in user.items() if k in UserResponse.model_fields})
    
    # Try JWT token
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        user_id = payload.get("sub")
        if not user_id:
            raise HTTPException(status_code=401, detail="Invalid token")
        
        user = await db.users.find_one({"user_id": user_id}, {"_id": 0})
        if not user:
            raise HTTPException(status_code=401, detail="User not found")
        user = normalize_user(user)
        return UserResponse(**{k: v for k, v in user.items() if k in UserResponse.model_fields})
    except JWTError:
        raise HTTPException(status_code=401, detail="Invalid token")

async def require_superagent(current_user: UserResponse = Depends(get_current_user)):
    if current_user.role != "superagent":
        raise HTTPException(status_code=403, detail="SuperAgent access required")
    return current_user

# ==================== AUTH ROUTES ====================

@auth_router.post("/register", response_model=TokenResponse)
async def register(user_data: UserCreate, response: Response):
    existing = await db.users.find_one({"email": user_data.email}, {"_id": 0})
    if existing:
        raise HTTPException(status_code=400, detail="Email already registered")
    
    user_id = f"user_{uuid.uuid4().hex[:12]}"
    hashed_password = pwd_context.hash(user_data.password)
    
    user_doc = {
        "user_id": user_id,
        "email": user_data.email,
        "full_name": user_data.full_name,
        "password": hashed_password,
        "role": user_data.role,
        "picture": None,
        "is_active": True,
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    
    await db.users.insert_one(user_doc)
    
    access_token = create_access_token({"sub": user_id})
    
    response.set_cookie(
        key="session_token",
        value=access_token,
        httponly=True,
        secure=True,
        samesite="none",
        path="/",
        max_age=7*24*60*60
    )
    
    return TokenResponse(
        access_token=access_token,
        user=UserResponse(user_id=user_id, email=user_data.email, full_name=user_data.full_name, role=user_data.role)
    )

@auth_router.post("/login", response_model=TokenResponse)
async def login(user_data: UserLogin, response: Response):
    user = await db.users.find_one({"email": user_data.email}, {"_id": 0})
    if not user:
        raise HTTPException(status_code=401, detail="Invalid credentials")
    
    if not user.get("is_active", True):
        raise HTTPException(status_code=401, detail="Account deactivated")
    
    if not pwd_context.verify(user_data.password, user.get("password", "")):
        raise HTTPException(status_code=401, detail="Invalid credentials")
    
    access_token = create_access_token({"sub": user["user_id"]})
    
    response.set_cookie(
        key="session_token",
        value=access_token,
        httponly=True,
        secure=True,
        samesite="none",
        path="/",
        max_age=7*24*60*60
    )
    
    return TokenResponse(
        access_token=access_token,
        user=UserResponse(
            user_id=user["user_id"],
            email=user["email"],
            full_name=user.get("full_name", user.get("name", "")),
            role=user.get("role", "agent"),
            picture=user.get("picture"),
            is_active=user.get("is_active", True)
        )
    )

@auth_router.post("/session")
async def process_session(request: Request, response: Response):
    body = await request.json()
    session_id = body.get("session_id")
    
    if not session_id:
        raise HTTPException(status_code=400, detail="session_id required")
    
    async with httpx.AsyncClient() as http_client:
        try:
            res = await http_client.get(
                "https://demobackend.emergentagent.com/auth/v1/env/oauth/session-data",
                headers={"X-Session-ID": session_id}
            )
            if res.status_code != 200:
                raise HTTPException(status_code=401, detail="Invalid session")
            
            session_data = res.json()
        except httpx.RequestError:
            raise HTTPException(status_code=500, detail="Auth service unavailable")
    
    email = session_data.get("email")
    name = session_data.get("name")
    picture = session_data.get("picture")
    session_token = session_data.get("session_token")
    
    existing_user = await db.users.find_one({"email": email}, {"_id": 0})
    
    if existing_user:
        user_id = existing_user["user_id"]
        await db.users.update_one(
            {"user_id": user_id},
            {"$set": {"full_name": name, "picture": picture}}
        )
        role = existing_user.get("role", "agent")
    else:
        user_id = f"user_{uuid.uuid4().hex[:12]}"
        role = "superagent" if await db.users.count_documents({}) == 0 else "agent"
        user_doc = {
            "user_id": user_id,
            "email": email,
            "full_name": name,
            "picture": picture,
            "password": None,
            "role": role,
            "is_active": True,
            "created_at": datetime.now(timezone.utc).isoformat()
        }
        await db.users.insert_one(user_doc)
    
    expires_at = datetime.now(timezone.utc) + timedelta(days=7)
    await db.user_sessions.insert_one({
        "user_id": user_id,
        "session_token": session_token,
        "expires_at": expires_at.isoformat(),
        "created_at": datetime.now(timezone.utc).isoformat()
    })
    
    response.set_cookie(
        key="session_token",
        value=session_token,
        httponly=True,
        secure=True,
        samesite="none",
        path="/",
        max_age=7*24*60*60
    )
    
    return {
        "user": {
            "user_id": user_id,
            "email": email,
            "full_name": name,
            "picture": picture,
            "role": role
        }
    }

@auth_router.get("/me", response_model=UserResponse)
async def get_me(current_user: UserResponse = Depends(get_current_user)):
    return current_user

@auth_router.post("/logout")
async def logout(request: Request, response: Response):
    token = request.cookies.get("session_token")
    if token:
        await db.user_sessions.delete_many({"session_token": token})
    
    response.delete_cookie(key="session_token", path="/")
    return {"message": "Logged out successfully"}

# ==================== USERS ROUTES ====================

@users_router.get("", response_model=List[UserResponse])
async def get_users(current_user: UserResponse = Depends(get_current_user)):
    users = await db.users.find({}, {"_id": 0, "password": 0}).to_list(1000)
    result = []
    for u in users:
        # Handle legacy users without role field
        if 'role' not in u:
            u['role'] = 'agent'
        if 'full_name' not in u and 'name' in u:
            u['full_name'] = u['name']
        if 'is_active' not in u:
            u['is_active'] = True
        result.append(UserResponse(**{k: v for k, v in u.items() if k in UserResponse.model_fields}))
    return result

@users_router.post("", response_model=UserResponse)
async def create_user(user_data: UserCreate, current_user: UserResponse = Depends(require_superagent)):
    existing = await db.users.find_one({"email": user_data.email})
    if existing:
        raise HTTPException(status_code=400, detail="Email already exists")
    
    user_id = f"user_{uuid.uuid4().hex[:12]}"
    hashed_password = pwd_context.hash(user_data.password)
    
    user_doc = {
        "user_id": user_id,
        "email": user_data.email,
        "full_name": user_data.full_name,
        "password": hashed_password,
        "role": user_data.role,
        "picture": None,
        "is_active": True,
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    
    await db.users.insert_one(user_doc)
    return UserResponse(**{k: v for k, v in user_doc.items() if k not in ['_id', 'password']})

@users_router.put("/{user_id}", response_model=UserResponse)
async def update_user(user_id: str, role: Optional[str] = None, is_active: Optional[bool] = None, 
                      current_user: UserResponse = Depends(require_superagent)):
    update_data = {}
    if role is not None:
        update_data["role"] = role
    if is_active is not None:
        update_data["is_active"] = is_active
    
    if not update_data:
        raise HTTPException(status_code=400, detail="No data to update")
    
    await db.users.update_one({"user_id": user_id}, {"$set": update_data})
    user = await db.users.find_one({"user_id": user_id}, {"_id": 0, "password": 0})
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    return UserResponse(**user)

# ==================== CLIENTS ROUTES ====================

@clients_router.get("", response_model=List[ClientResponse])
async def get_clients(search: Optional[str] = None, current_user: UserResponse = Depends(get_current_user)):
    query = {}
    if search:
        query = {
            "$or": [
                {"full_name": {"$regex": search, "$options": "i"}},
                {"first_name": {"$regex": search, "$options": "i"}},
                {"last_name": {"$regex": search, "$options": "i"}},
                {"email": {"$regex": search, "$options": "i"}},
                {"phone": {"$regex": search, "$options": "i"}}
            ]
        }
    clients = await db.clients.find(query, {"_id": 0}).to_list(1000)
    result = []
    for c in clients:
        c = normalize_client(c)
        if isinstance(c.get('created_at'), str):
            c['created_at'] = datetime.fromisoformat(c['created_at'])
        result.append(ClientResponse(**{k: v for k, v in c.items() if k in ClientResponse.model_fields}))
    return result

@clients_router.post("", response_model=ClientResponse)
async def create_client(client_data: ClientCreate, current_user: UserResponse = Depends(get_current_user)):
    client_id = f"client_{uuid.uuid4().hex[:12]}"
    now = datetime.now(timezone.utc)
    
    client_doc = {
        "client_id": client_id,
        **client_data.model_dump(),
        "created_at": now.isoformat()
    }
    
    await db.clients.insert_one(client_doc)
    client_doc['created_at'] = now
    return ClientResponse(**{k: v for k, v in client_doc.items() if k != '_id'})

@clients_router.get("/{client_id}", response_model=ClientResponse)
async def get_client(client_id: str, current_user: UserResponse = Depends(get_current_user)):
    client = await db.clients.find_one({"client_id": client_id}, {"_id": 0})
    if not client:
        raise HTTPException(status_code=404, detail="Client not found")
    client = normalize_client(client)
    if isinstance(client.get('created_at'), str):
        client['created_at'] = datetime.fromisoformat(client['created_at'])
    return ClientResponse(**{k: v for k, v in client.items() if k in ClientResponse.model_fields})

@clients_router.put("/{client_id}", response_model=ClientResponse)
async def update_client(client_id: str, client_data: ClientCreate, current_user: UserResponse = Depends(get_current_user)):
    existing = await db.clients.find_one({"client_id": client_id})
    if not existing:
        raise HTTPException(status_code=404, detail="Client not found")
    
    await db.clients.update_one({"client_id": client_id}, {"$set": client_data.model_dump()})
    
    client = await db.clients.find_one({"client_id": client_id}, {"_id": 0})
    client = normalize_client(client)
    if isinstance(client.get('created_at'), str):
        client['created_at'] = datetime.fromisoformat(client['created_at'])
    return ClientResponse(**{k: v for k, v in client.items() if k in ClientResponse.model_fields})

@clients_router.delete("/{client_id}")
async def delete_client(client_id: str, current_user: UserResponse = Depends(get_current_user)):
    result = await db.clients.delete_one({"client_id": client_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Client not found")
    return {"message": "Client deleted"}

# ==================== DEVICE MODELS ROUTES ====================

@device_models_router.get("", response_model=List[DeviceModelResponse])
async def get_device_models(brand: Optional[str] = None, category: Optional[str] = None,
                            current_user: UserResponse = Depends(get_current_user)):
    query = {}
    if brand:
        query["brand"] = {"$regex": brand, "$options": "i"}
    if category:
        query["category"] = category
    
    models = await db.device_models.find(query, {"_id": 0}).to_list(1000)
    for m in models:
        if isinstance(m.get('created_at'), str):
            m['created_at'] = datetime.fromisoformat(m['created_at'])
    return models

@device_models_router.post("", response_model=DeviceModelResponse)
async def create_device_model(model_data: DeviceModelCreate, current_user: UserResponse = Depends(get_current_user)):
    model_id = f"model_{uuid.uuid4().hex[:12]}"
    now = datetime.now(timezone.utc)
    
    model_doc = {
        "model_id": model_id,
        **model_data.model_dump(),
        "created_at": now.isoformat()
    }
    
    await db.device_models.insert_one(model_doc)
    model_doc['created_at'] = now
    return DeviceModelResponse(**{k: v for k, v in model_doc.items() if k != '_id'})

@device_models_router.put("/{model_id}", response_model=DeviceModelResponse)
async def update_device_model(model_id: str, model_data: DeviceModelCreate, 
                              current_user: UserResponse = Depends(get_current_user)):
    existing = await db.device_models.find_one({"model_id": model_id})
    if not existing:
        raise HTTPException(status_code=404, detail="Model not found")
    
    await db.device_models.update_one({"model_id": model_id}, {"$set": model_data.model_dump()})
    
    model = await db.device_models.find_one({"model_id": model_id}, {"_id": 0})
    if isinstance(model.get('created_at'), str):
        model['created_at'] = datetime.fromisoformat(model['created_at'])
    return DeviceModelResponse(**model)

@device_models_router.delete("/{model_id}")
async def delete_device_model(model_id: str, current_user: UserResponse = Depends(get_current_user)):
    result = await db.device_models.delete_one({"model_id": model_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Model not found")
    return {"message": "Model deleted"}

# ==================== SERVICES ROUTES ====================

@services_router.get("", response_model=List[ServiceResponse])
async def get_services(current_user: UserResponse = Depends(get_current_user)):
    services = await db.services.find({}, {"_id": 0}).to_list(1000)
    result = []
    for s in services:
        if isinstance(s.get('created_at'), str):
            s['created_at'] = datetime.fromisoformat(s['created_at'])
        # Handle legacy field names
        if 'base_price' in s and 'price_ttc' not in s:
            s['price_ttc'] = s['base_price']
        if 'estimated_duration' in s and 'duration_minutes' not in s:
            s['duration_minutes'] = s['estimated_duration']
        if 'compatible_models' not in s:
            s['compatible_models'] = []
        result.append(ServiceResponse(**{k: v for k, v in s.items() if k in ServiceResponse.model_fields}))
    return result

@services_router.post("", response_model=ServiceResponse)
async def create_service(service_data: ServiceCreate, current_user: UserResponse = Depends(get_current_user)):
    service_id = f"service_{uuid.uuid4().hex[:12]}"
    now = datetime.now(timezone.utc)
    
    service_doc = {
        "service_id": service_id,
        **service_data.model_dump(),
        "created_at": now.isoformat()
    }
    
    await db.services.insert_one(service_doc)
    service_doc['created_at'] = now
    return ServiceResponse(**{k: v for k, v in service_doc.items() if k != '_id'})

@services_router.put("/{service_id}", response_model=ServiceResponse)
async def update_service(service_id: str, service_data: ServiceCreate, 
                         current_user: UserResponse = Depends(get_current_user)):
    existing = await db.services.find_one({"service_id": service_id})
    if not existing:
        raise HTTPException(status_code=404, detail="Service not found")
    
    await db.services.update_one({"service_id": service_id}, {"$set": service_data.model_dump()})
    
    service = await db.services.find_one({"service_id": service_id}, {"_id": 0})
    if isinstance(service.get('created_at'), str):
        service['created_at'] = datetime.fromisoformat(service['created_at'])
    return ServiceResponse(**service)

@services_router.delete("/{service_id}")
async def delete_service(service_id: str, current_user: UserResponse = Depends(get_current_user)):
    result = await db.services.delete_one({"service_id": service_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Service not found")
    return {"message": "Service deleted"}

# ==================== PARTS ROUTES ====================

@parts_router.get("", response_model=List[PartResponse])
async def get_parts(out_of_stock: Optional[bool] = None, on_order: Optional[bool] = None,
                    current_user: UserResponse = Depends(get_current_user)):
    query = {}
    if out_of_stock:
        query["stock_qty"] = 0
    if on_order is not None:
        query["is_on_order"] = on_order
    
    parts = await db.parts.find(query, {"_id": 0}).to_list(1000)
    for p in parts:
        if isinstance(p.get('created_at'), str):
            p['created_at'] = datetime.fromisoformat(p['created_at'])
    return parts

@parts_router.post("", response_model=PartResponse)
async def create_part(part_data: PartCreate, current_user: UserResponse = Depends(get_current_user)):
    part_id = f"part_{uuid.uuid4().hex[:12]}"
    now = datetime.now(timezone.utc)
    
    part_doc = {
        "part_id": part_id,
        **part_data.model_dump(),
        "created_at": now.isoformat()
    }
    
    await db.parts.insert_one(part_doc)
    part_doc['created_at'] = now
    return PartResponse(**{k: v for k, v in part_doc.items() if k != '_id'})

@parts_router.put("/{part_id}", response_model=PartResponse)
async def update_part(part_id: str, part_data: PartCreate, current_user: UserResponse = Depends(get_current_user)):
    existing = await db.parts.find_one({"part_id": part_id})
    if not existing:
        raise HTTPException(status_code=404, detail="Part not found")
    
    await db.parts.update_one({"part_id": part_id}, {"$set": part_data.model_dump()})
    
    part = await db.parts.find_one({"part_id": part_id}, {"_id": 0})
    if isinstance(part.get('created_at'), str):
        part['created_at'] = datetime.fromisoformat(part['created_at'])
    return PartResponse(**part)

@parts_router.delete("/{part_id}")
async def delete_part(part_id: str, current_user: UserResponse = Depends(get_current_user)):
    result = await db.parts.delete_one({"part_id": part_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Part not found")
    return {"message": "Part deleted"}

# ==================== PRODUCTS ROUTES ====================

@products_router.get("", response_model=List[ProductResponse])
async def get_products(search: Optional[str] = None, current_user: UserResponse = Depends(get_current_user)):
    query = {}
    if search:
        query = {"name": {"$regex": search, "$options": "i"}}
    products = await db.products.find(query, {"_id": 0}).to_list(1000)
    for p in products:
        if isinstance(p.get('created_at'), str):
            p['created_at'] = datetime.fromisoformat(p['created_at'])
    return products

@products_router.post("", response_model=ProductResponse)
async def create_product(product_data: ProductCreate, current_user: UserResponse = Depends(get_current_user)):
    product_id = f"product_{uuid.uuid4().hex[:12]}"
    now = datetime.now(timezone.utc)
    
    product_doc = {
        "product_id": product_id,
        **product_data.model_dump(),
        "created_at": now.isoformat()
    }
    
    await db.products.insert_one(product_doc)
    product_doc['created_at'] = now
    return ProductResponse(**{k: v for k, v in product_doc.items() if k != '_id'})

@products_router.put("/{product_id}", response_model=ProductResponse)
async def update_product(product_id: str, product_data: ProductCreate, 
                         current_user: UserResponse = Depends(get_current_user)):
    existing = await db.products.find_one({"product_id": product_id})
    if not existing:
        raise HTTPException(status_code=404, detail="Product not found")
    
    await db.products.update_one({"product_id": product_id}, {"$set": product_data.model_dump()})
    
    product = await db.products.find_one({"product_id": product_id}, {"_id": 0})
    if isinstance(product.get('created_at'), str):
        product['created_at'] = datetime.fromisoformat(product['created_at'])
    return ProductResponse(**product)

@products_router.delete("/{product_id}")
async def delete_product(product_id: str, current_user: UserResponse = Depends(get_current_user)):
    result = await db.products.delete_one({"product_id": product_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Product not found")
    return {"message": "Product deleted"}

# ==================== TICKETS ROUTES ====================

async def enrich_ticket(ticket: dict) -> dict:
    """Add client, device model, and agent info to ticket"""
    if ticket.get('client_id'):
        client = await db.clients.find_one({"client_id": ticket['client_id']}, {"_id": 0})
        if client:
            client = normalize_client(client)
            if isinstance(client.get('created_at'), str):
                client['created_at'] = datetime.fromisoformat(client['created_at'])
            ticket['client'] = client
    
    if ticket.get('device_model_id'):
        model = await db.device_models.find_one({"model_id": ticket['device_model_id']}, {"_id": 0})
        if model:
            if isinstance(model.get('created_at'), str):
                model['created_at'] = datetime.fromisoformat(model['created_at'])
            ticket['device_model'] = model
    
    if ticket.get('assigned_agent_id'):
        agent = await db.users.find_one({"user_id": ticket['assigned_agent_id']}, {"_id": 0, "password": 0})
        if agent:
            agent = normalize_user(agent)
            ticket['assigned_agent'] = agent
    
    return ticket

async def create_auto_message(ticket_id: str, content: str):
    """Create automatic message for a ticket"""
    message_id = f"msg_{uuid.uuid4().hex[:12]}"
    message_doc = {
        "message_id": message_id,
        "ticket_id": ticket_id,
        "content": content,
        "is_auto": True,
        "sent_at": datetime.now(timezone.utc).isoformat(),
        "author_id": None,
        "author_name": "Système"
    }
    await db.messages.insert_one(message_doc)

@tickets_router.get("", response_model=List[TicketResponse])
async def get_tickets(status: Optional[str] = None, current_user: UserResponse = Depends(get_current_user)):
    query = {}
    if status:
        query["status"] = status
    
    tickets = await db.tickets.find(query, {"_id": 0}).sort("created_at", -1).to_list(1000)
    
    enriched_tickets = []
    for ticket in tickets:
        if isinstance(ticket.get('created_at'), str):
            ticket['created_at'] = datetime.fromisoformat(ticket['created_at'])
        if isinstance(ticket.get('updated_at'), str):
            ticket['updated_at'] = datetime.fromisoformat(ticket['updated_at'])
        if isinstance(ticket.get('scheduled_start'), str):
            ticket['scheduled_start'] = datetime.fromisoformat(ticket['scheduled_start'])
        if isinstance(ticket.get('scheduled_end'), str):
            ticket['scheduled_end'] = datetime.fromisoformat(ticket['scheduled_end'])
        
        ticket = await enrich_ticket(ticket)
        enriched_tickets.append(ticket)
    
    return enriched_tickets

@tickets_router.post("", response_model=TicketResponse)
async def create_ticket(ticket_data: TicketCreate, current_user: UserResponse = Depends(get_current_user)):
    ticket_id = f"ticket_{uuid.uuid4().hex[:12]}"
    ref = generate_ticket_ref()
    
    # Ensure unique ref
    while await db.tickets.find_one({"ref": ref}):
        ref = generate_ticket_ref()
    
    now = datetime.now(timezone.utc)
    
    ticket_dict = ticket_data.model_dump()
    
    # Convert datetime to ISO string for MongoDB
    if ticket_dict.get('scheduled_start'):
        ticket_dict['scheduled_start'] = ticket_dict['scheduled_start'].isoformat()
    if ticket_dict.get('scheduled_end'):
        ticket_dict['scheduled_end'] = ticket_dict['scheduled_end'].isoformat()
    
    ticket_doc = {
        "ticket_id": ticket_id,
        "ref": ref,
        **ticket_dict,
        "created_at": now.isoformat(),
        "updated_at": now.isoformat()
    }
    
    await db.tickets.insert_one(ticket_doc)
    
    # Return enriched ticket
    ticket = await db.tickets.find_one({"ticket_id": ticket_id}, {"_id": 0})
    ticket['created_at'] = now
    ticket['updated_at'] = now
    if ticket.get('scheduled_start'):
        ticket['scheduled_start'] = datetime.fromisoformat(ticket['scheduled_start'])
    if ticket.get('scheduled_end'):
        ticket['scheduled_end'] = datetime.fromisoformat(ticket['scheduled_end'])
    
    ticket = await enrich_ticket(ticket)
    return TicketResponse(**ticket)

@tickets_router.get("/{ticket_id}", response_model=TicketResponse)
async def get_ticket(ticket_id: str, current_user: UserResponse = Depends(get_current_user)):
    ticket = await db.tickets.find_one({"ticket_id": ticket_id}, {"_id": 0})
    if not ticket:
        raise HTTPException(status_code=404, detail="Ticket not found")
    
    if isinstance(ticket.get('created_at'), str):
        ticket['created_at'] = datetime.fromisoformat(ticket['created_at'])
    if isinstance(ticket.get('updated_at'), str):
        ticket['updated_at'] = datetime.fromisoformat(ticket['updated_at'])
    if isinstance(ticket.get('scheduled_start'), str):
        ticket['scheduled_start'] = datetime.fromisoformat(ticket['scheduled_start'])
    if isinstance(ticket.get('scheduled_end'), str):
        ticket['scheduled_end'] = datetime.fromisoformat(ticket['scheduled_end'])
    
    ticket = await enrich_ticket(ticket)
    return TicketResponse(**ticket)

@tickets_router.put("/{ticket_id}", response_model=TicketResponse)
async def update_ticket(ticket_id: str, ticket_data: TicketUpdate, 
                        current_user: UserResponse = Depends(get_current_user)):
    existing = await db.tickets.find_one({"ticket_id": ticket_id})
    if not existing:
        raise HTTPException(status_code=404, detail="Ticket not found")
    
    old_status = existing.get('status')
    
    now = datetime.now(timezone.utc)
    update_dict = {k: v for k, v in ticket_data.model_dump().items() if v is not None}
    
    # Convert datetime to ISO string for MongoDB
    if update_dict.get('scheduled_start'):
        update_dict['scheduled_start'] = update_dict['scheduled_start'].isoformat()
    if update_dict.get('scheduled_end'):
        update_dict['scheduled_end'] = update_dict['scheduled_end'].isoformat()
    
    update_dict["updated_at"] = now.isoformat()
    
    await db.tickets.update_one({"ticket_id": ticket_id}, {"$set": update_dict})
    
    # AUTOMATION: Create auto messages on status change
    new_status = update_dict.get('status')
    if new_status and new_status != old_status:
        if new_status == 'to_order':
            await create_auto_message(ticket_id, "Traitement en pause : une pièce doit être commandée.")
        elif new_status == 'completed':
            await create_auto_message(ticket_id, "Réparation terminée : vous pouvez venir récupérer votre appareil.")
    
    ticket = await db.tickets.find_one({"ticket_id": ticket_id}, {"_id": 0})
    if isinstance(ticket.get('created_at'), str):
        ticket['created_at'] = datetime.fromisoformat(ticket['created_at'])
    ticket['updated_at'] = now
    if isinstance(ticket.get('scheduled_start'), str):
        ticket['scheduled_start'] = datetime.fromisoformat(ticket['scheduled_start'])
    if isinstance(ticket.get('scheduled_end'), str):
        ticket['scheduled_end'] = datetime.fromisoformat(ticket['scheduled_end'])
    
    ticket = await enrich_ticket(ticket)
    return TicketResponse(**ticket)

@tickets_router.delete("/{ticket_id}")
async def delete_ticket(ticket_id: str, current_user: UserResponse = Depends(get_current_user)):
    result = await db.tickets.delete_one({"ticket_id": ticket_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Ticket not found")
    # Also delete associated messages
    await db.messages.delete_many({"ticket_id": ticket_id})
    return {"message": "Ticket deleted"}

# Signature endpoint
@tickets_router.post("/{ticket_id}/signature")
async def save_signature(ticket_id: str, request: Request, current_user: UserResponse = Depends(get_current_user)):
    ticket = await db.tickets.find_one({"ticket_id": ticket_id})
    if not ticket:
        raise HTTPException(status_code=404, detail="Ticket not found")
    
    body = await request.json()
    signature_data = body.get("signature")
    
    if not signature_data:
        raise HTTPException(status_code=400, detail="Signature data required")
    
    await db.tickets.update_one(
        {"ticket_id": ticket_id},
        {"$set": {"signature": signature_data, "updated_at": datetime.now(timezone.utc).isoformat()}}
    )
    
    return {"message": "Signature saved"}

# ==================== MESSAGES ROUTES ====================

@messages_router.get("/{ticket_id}", response_model=List[MessageResponse])
async def get_messages(ticket_id: str, current_user: UserResponse = Depends(get_current_user)):
    messages = await db.messages.find({"ticket_id": ticket_id}, {"_id": 0}).sort("sent_at", 1).to_list(100)
    for m in messages:
        if isinstance(m.get('sent_at'), str):
            m['sent_at'] = datetime.fromisoformat(m['sent_at'])
    return messages

@messages_router.post("", response_model=MessageResponse)
async def create_message(message_data: MessageCreate, current_user: UserResponse = Depends(get_current_user)):
    # Verify ticket exists
    ticket = await db.tickets.find_one({"ticket_id": message_data.ticket_id})
    if not ticket:
        raise HTTPException(status_code=404, detail="Ticket not found")
    
    message_id = f"msg_{uuid.uuid4().hex[:12]}"
    now = datetime.now(timezone.utc)
    
    message_doc = {
        "message_id": message_id,
        "ticket_id": message_data.ticket_id,
        "content": message_data.content,
        "is_auto": False,
        "sent_at": now.isoformat(),
        "author_id": current_user.user_id,
        "author_name": current_user.full_name
    }
    
    await db.messages.insert_one(message_doc)
    message_doc['sent_at'] = now
    return MessageResponse(**{k: v for k, v in message_doc.items() if k != '_id'})

# ==================== INVOICES ROUTES ====================

async def get_next_invoice_number():
    counter = await db.counters.find_one_and_update(
        {"_id": "invoice_number"},
        {"$inc": {"seq": 1}},
        upsert=True,
        return_document=True
    )
    year = datetime.now().year
    return f"FAC-{year}-{counter['seq']:05d}"

@invoices_router.get("/{ticket_id}", response_model=Optional[InvoiceResponse])
async def get_invoice(ticket_id: str, current_user: UserResponse = Depends(get_current_user)):
    invoice = await db.invoices.find_one({"ticket_id": ticket_id}, {"_id": 0})
    if not invoice:
        return None
    if isinstance(invoice.get('created_at'), str):
        invoice['created_at'] = datetime.fromisoformat(invoice['created_at'])
    return InvoiceResponse(**invoice)

@invoices_router.post("/{ticket_id}", response_model=InvoiceResponse)
async def create_invoice(ticket_id: str, current_user: UserResponse = Depends(get_current_user)):
    # Check if invoice already exists
    existing = await db.invoices.find_one({"ticket_id": ticket_id})
    if existing:
        raise HTTPException(status_code=400, detail="Invoice already exists for this ticket")
    
    # Get ticket
    ticket = await db.tickets.find_one({"ticket_id": ticket_id})
    if not ticket:
        raise HTTPException(status_code=404, detail="Ticket not found")
    
    invoice_id = f"inv_{uuid.uuid4().hex[:12]}"
    invoice_number = await get_next_invoice_number()
    now = datetime.now(timezone.utc)
    
    invoice_doc = {
        "invoice_id": invoice_id,
        "ticket_id": ticket_id,
        "invoice_number": invoice_number,
        "created_at": now.isoformat(),
        "total_ttc": ticket.get("total_ttc", 0),
        "pdf_url": None
    }
    
    await db.invoices.insert_one(invoice_doc)
    invoice_doc['created_at'] = now
    return InvoiceResponse(**{k: v for k, v in invoice_doc.items() if k != '_id'})

# ==================== PURCHASES ROUTES (Achat de matériel) ====================

# Directory for storing uploaded files
UPLOAD_DIR = Path("/app/backend/uploads")
UPLOAD_DIR.mkdir(exist_ok=True)

ALLOWED_EXTENSIONS = {'.jpg', '.jpeg', '.png', '.pdf'}
MAX_FILE_SIZE = 5 * 1024 * 1024  # 5MB

async def save_upload_file(file: UploadFile, prefix: str) -> str:
    """Save uploaded file and return the URL path"""
    if not file.filename:
        raise HTTPException(status_code=400, detail="No filename provided")
    
    ext = Path(file.filename).suffix.lower()
    if ext not in ALLOWED_EXTENSIONS:
        raise HTTPException(status_code=400, detail=f"File type not allowed. Allowed: {', '.join(ALLOWED_EXTENSIONS)}")
    
    # Read file content
    content = await file.read()
    if len(content) > MAX_FILE_SIZE:
        raise HTTPException(status_code=400, detail="File too large. Max 5MB allowed")
    
    # Generate unique filename
    filename = f"{prefix}_{uuid.uuid4().hex[:8]}{ext}"
    filepath = UPLOAD_DIR / filename
    
    async with aiofiles.open(filepath, 'wb') as f:
        await f.write(content)
    
    return f"/api/uploads/{filename}"

@purchases_router.get("", response_model=List[PurchaseResponse])
async def get_purchases(current_user: UserResponse = Depends(get_current_user)):
    purchases = await db.purchases.find({}, {"_id": 0}).sort("created_at", -1).to_list(1000)
    for p in purchases:
        if isinstance(p.get('created_at'), str):
            p['created_at'] = datetime.fromisoformat(p['created_at'])
        if isinstance(p.get('purchase_date'), str):
            p['purchase_date'] = datetime.fromisoformat(p['purchase_date'])
    return purchases

@purchases_router.post("", response_model=PurchaseResponse)
async def create_purchase(purchase_data: PurchaseCreate, current_user: UserResponse = Depends(get_current_user)):
    purchase_id = f"purchase_{uuid.uuid4().hex[:12]}"
    now = datetime.now(timezone.utc)
    
    purchase_dict = purchase_data.model_dump()
    if purchase_dict.get('purchase_date'):
        purchase_dict['purchase_date'] = purchase_dict['purchase_date'].isoformat()
    
    purchase_doc = {
        "purchase_id": purchase_id,
        **purchase_dict,
        "receipt_photo_url": None,
        "id_photo_url": None,
        "created_by": current_user.user_id,
        "created_at": now.isoformat()
    }
    
    await db.purchases.insert_one(purchase_doc)
    purchase_doc['created_at'] = now
    if purchase_doc.get('purchase_date'):
        purchase_doc['purchase_date'] = datetime.fromisoformat(purchase_doc['purchase_date'])
    return PurchaseResponse(**{k: v for k, v in purchase_doc.items() if k != '_id'})

@purchases_router.get("/{purchase_id}", response_model=PurchaseResponse)
async def get_purchase(purchase_id: str, current_user: UserResponse = Depends(get_current_user)):
    purchase = await db.purchases.find_one({"purchase_id": purchase_id}, {"_id": 0})
    if not purchase:
        raise HTTPException(status_code=404, detail="Purchase not found")
    if isinstance(purchase.get('created_at'), str):
        purchase['created_at'] = datetime.fromisoformat(purchase['created_at'])
    if isinstance(purchase.get('purchase_date'), str):
        purchase['purchase_date'] = datetime.fromisoformat(purchase['purchase_date'])
    return PurchaseResponse(**purchase)

@purchases_router.put("/{purchase_id}", response_model=PurchaseResponse)
async def update_purchase(purchase_id: str, purchase_data: PurchaseUpdate, 
                          current_user: UserResponse = Depends(get_current_user)):
    existing = await db.purchases.find_one({"purchase_id": purchase_id})
    if not existing:
        raise HTTPException(status_code=404, detail="Purchase not found")
    
    update_dict = {k: v for k, v in purchase_data.model_dump().items() if v is not None}
    if update_dict.get('purchase_date'):
        update_dict['purchase_date'] = update_dict['purchase_date'].isoformat()
    
    if update_dict:
        await db.purchases.update_one({"purchase_id": purchase_id}, {"$set": update_dict})
    
    purchase = await db.purchases.find_one({"purchase_id": purchase_id}, {"_id": 0})
    if isinstance(purchase.get('created_at'), str):
        purchase['created_at'] = datetime.fromisoformat(purchase['created_at'])
    if isinstance(purchase.get('purchase_date'), str):
        purchase['purchase_date'] = datetime.fromisoformat(purchase['purchase_date'])
    return PurchaseResponse(**purchase)

@purchases_router.delete("/{purchase_id}")
async def delete_purchase(purchase_id: str, current_user: UserResponse = Depends(get_current_user)):
    result = await db.purchases.delete_one({"purchase_id": purchase_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Purchase not found")
    return {"message": "Purchase deleted"}

@purchases_router.post("/{purchase_id}/receipt-photo")
async def upload_receipt_photo(purchase_id: str, file: UploadFile = File(...),
                               current_user: UserResponse = Depends(get_current_user)):
    purchase = await db.purchases.find_one({"purchase_id": purchase_id})
    if not purchase:
        raise HTTPException(status_code=404, detail="Purchase not found")
    
    url = await save_upload_file(file, f"receipt_{purchase_id}")
    await db.purchases.update_one({"purchase_id": purchase_id}, {"$set": {"receipt_photo_url": url}})
    return {"url": url, "message": "Receipt photo uploaded"}

@purchases_router.post("/{purchase_id}/id-photo")
async def upload_id_photo(purchase_id: str, file: UploadFile = File(...),
                          current_user: UserResponse = Depends(get_current_user)):
    purchase = await db.purchases.find_one({"purchase_id": purchase_id})
    if not purchase:
        raise HTTPException(status_code=404, detail="Purchase not found")
    
    url = await save_upload_file(file, f"id_{purchase_id}")
    await db.purchases.update_one({"purchase_id": purchase_id}, {"$set": {"id_photo_url": url}})
    return {"url": url, "message": "ID photo uploaded"}

# Serve uploaded files
@api_router.get("/uploads/{filename}")
async def get_upload(filename: str):
    filepath = UPLOAD_DIR / filename
    if not filepath.exists():
        raise HTTPException(status_code=404, detail="File not found")
    return FileResponse(filepath)

# ==================== STATS ROUTE ====================

@api_router.get("/stats")
async def get_stats(current_user: UserResponse = Depends(get_current_user)):
    total_tickets = await db.tickets.count_documents({})
    total_clients = await db.clients.count_documents({})
    
    # Tickets by status
    pipeline = [
        {"$group": {"_id": "$status", "count": {"$sum": 1}, "total": {"$sum": "$total_ttc"}}}
    ]
    status_stats = await db.tickets.aggregate(pipeline).to_list(10)
    
    # Low stock parts
    low_stock_parts = await db.parts.count_documents({"stock_qty": {"$lte": 5}})
    
    return {
        "total_tickets": total_tickets,
        "total_clients": total_clients,
        "low_stock_parts": low_stock_parts,
        "by_status": {s["_id"]: {"count": s["count"], "total": s["total"]} for s in status_stats}
    }

# ==================== IMPORT/EXPORT ROUTES ====================

@api_router.post("/import/clients")
async def import_clients(file: UploadFile, current_user: UserResponse = Depends(require_superagent)):
    import csv
    import io
    
    content = await file.read()
    decoded = content.decode('utf-8')
    reader = csv.DictReader(io.StringIO(decoded))
    
    imported = 0
    for row in reader:
        client_id = f"client_{uuid.uuid4().hex[:12]}"
        client_doc = {
            "client_id": client_id,
            "full_name": row.get('full_name', row.get('name', '')),
            "phone": row.get('phone', ''),
            "email": row.get('email', ''),
            "created_at": datetime.now(timezone.utc).isoformat()
        }
        await db.clients.insert_one(client_doc)
        imported += 1
    
    return {"message": f"{imported} clients imported"}

@api_router.get("/export/tickets")
async def export_tickets(current_user: UserResponse = Depends(require_superagent)):
    tickets = await db.tickets.find({}, {"_id": 0}).to_list(10000)
    return {"tickets": tickets}

@api_router.get("/export/clients")
async def export_clients(current_user: UserResponse = Depends(require_superagent)):
    clients = await db.clients.find({}, {"_id": 0}).to_list(10000)
    return {"clients": clients}

# ==================== ROOT ROUTE ====================

@api_router.get("/")
async def root():
    return {"message": "Atelierpro37 API", "version": "2.0.0"}

# Include all routers
api_router.include_router(auth_router)
api_router.include_router(users_router)
api_router.include_router(clients_router)
api_router.include_router(devices_router)
api_router.include_router(device_models_router)
api_router.include_router(services_router)
api_router.include_router(parts_router)
api_router.include_router(products_router)
api_router.include_router(tickets_router)
api_router.include_router(messages_router)
api_router.include_router(invoices_router)
api_router.include_router(purchases_router)

app.include_router(api_router)

# CORS
app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

# Logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()

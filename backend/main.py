
import os
import json
import asyncio
import jwt
import fitz
import secrets
import hashlib
import hmac
from groq import Groq
from datetime import datetime, timedelta, timezone
from io import BytesIO
from urllib.request import Request, urlopen
from urllib.error import HTTPError

from fastapi import (
    FastAPI,
    UploadFile,
    File,
    HTTPException,
    Depends
)

from fastapi.middleware.cors import CORSMiddleware
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials

from pydantic import BaseModel
from docx import Document
from sqlalchemy.orm import Session
from pwdlib import PasswordHash
from dotenv import load_dotenv

from database import SessionLocal, engine, Base
from models import User, Contract, ChatMessage, AgentAPIKey
# =========================================
# CREATE DATABASE TABLES
# =========================================

Base.metadata.create_all(bind=engine)
# =========================================
# ENVIRONMENT AND SECURITY CONFIGURATION
# =========================================

load_dotenv()

print("GEMINI API KEY LOADED:", bool(os.getenv("GEMINI_API_KEY")))

SECRET_KEY = os.getenv("JWT_SECRET_KEY")

if not SECRET_KEY or SECRET_KEY == "replace_this_with_a_long_random_secret":
    raise RuntimeError("Please configure a real JWT_SECRET_KEY in your .env file.")

ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 30

password_hash = PasswordHash.recommended()

# =========================================
# AI AGENT API KEY SECURITY
# =========================================

def generate_agent_api_key():

    raw_key = "ll_" + secrets.token_urlsafe(32)

    key_hash = hashlib.sha256(
        raw_key.encode()
    ).hexdigest()

    key_prefix = raw_key[:12]

    return raw_key, key_hash, key_prefix

oauth2_scheme = HTTPBearer()


# =========================================
# DATABASE SESSION
# =========================================

def get_db():
    db = SessionLocal()

    try:
        yield db
    finally:
        db.close()


# =========================================
# JWT TOKEN GENERATION
# =========================================

def create_access_token(data: dict):

    to_encode = data.copy()

    expire = datetime.now(timezone.utc) + timedelta(
        minutes=ACCESS_TOKEN_EXPIRE_MINUTES
    )

    to_encode.update({"exp": expire})

    encoded_jwt = jwt.encode(
        to_encode,
        SECRET_KEY,
        algorithm=ALGORITHM
    )

    return encoded_jwt


# =========================================
# JWT TOKEN VERIFICATION
# =========================================

def get_current_user(
    credentials: HTTPAuthorizationCredentials = Depends(oauth2_scheme),
    db: Session = Depends(get_db)
):

    token = credentials.credentials

    try:
        payload = jwt.decode(
            token,
            SECRET_KEY,
            algorithms=[ALGORITHM]
        )

        user_id = payload.get("sub")

        if user_id is None:
            raise HTTPException(
                status_code=401,
                detail="Invalid authentication token"
            )

        user_id = int(user_id)

    except (jwt.InvalidTokenError, ValueError, TypeError):

        raise HTTPException(
            status_code=401,
            detail="Invalid or expired token"
        )

    user = db.query(User).filter(
        User.id == user_id
    ).first()

    if user is None:
        raise HTTPException(
            status_code=401,
            detail="User not found"
        )

    return user



# =========================================
# AI AGENT API KEY AUTHENTICATION
# =========================================

def get_current_agent_user(
    credentials: HTTPAuthorizationCredentials = Depends(oauth2_scheme),
    db: Session = Depends(get_db)
):

    api_key = credentials.credentials

    if not api_key.startswith("ll_"):
        raise HTTPException(
            status_code=401,
            detail="Invalid AI agent API key."
        )

    key_hash = hashlib.sha256(
        api_key.encode()
    ).hexdigest()

    stored_key = db.query(AgentAPIKey).filter(
        AgentAPIKey.key_hash == key_hash,
        AgentAPIKey.is_active == True
    ).first()

    if not stored_key:
        raise HTTPException(
            status_code=401,
            detail="Invalid or revoked AI agent API key."
        )

    user = db.query(User).filter(
        User.id == stored_key.user_id
    ).first()

    if not user:
        raise HTTPException(
            status_code=401,
            detail="Associated user account not found."
        )

    return user




# =========================================
# COMBINED USER AND AI AGENT AUTHENTICATION
# =========================================

def get_authenticated_user(
    credentials: HTTPAuthorizationCredentials = Depends(oauth2_scheme),
    db: Session = Depends(get_db)
):

    token = credentials.credentials

    # Check whether this is an AI agent API key
    if token.startswith("ll_"):

        key_hash = hashlib.sha256(
            token.encode()
        ).hexdigest()

        stored_key = db.query(AgentAPIKey).filter(
            AgentAPIKey.key_hash == key_hash,
            AgentAPIKey.is_active == True
        ).first()

        if not stored_key:
            raise HTTPException(
                status_code=401,
                detail="Invalid or revoked AI agent API key."
            )

        user = db.query(User).filter(
            User.id == stored_key.user_id
        ).first()

        if not user:
            raise HTTPException(
                status_code=401,
                detail="Associated user account not found."
            )

        return user

    # Otherwise, validate the existing JWT login token
    try:
        payload = jwt.decode(
            token,
            SECRET_KEY,
            algorithms=[ALGORITHM]
        )

        user_id = int(payload.get("sub"))

    except (jwt.InvalidTokenError, ValueError, TypeError):
        raise HTTPException(
            status_code=401,
            detail="Invalid or expired authentication token."
        )

    user = db.query(User).filter(
        User.id == user_id
    ).first()

    if not user:
        raise HTTPException(
            status_code=401,
            detail="User not found."
        )

    return user



# =========================================
# FASTAPI APPLICATION
# =========================================

app = FastAPI(title="LegalLens API")


# =========================================
# CORS CONFIGURATION
# =========================================

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "https://legal-lens-ruddy.vercel.app"
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"]
)


# =========================================
# OLLAMA AI HELPER
# =========================================




def ask_ollama(prompt: str):

    api_key = os.getenv("GROQ_API_KEY")

    if not api_key:
        raise HTTPException(
            status_code=503,
            detail="Groq API key is not configured."
        )

    try:
        client = Groq(api_key=api_key)

        completion = client.chat.completions.create(
            model="openai/gpt-oss-120b",
            messages=[
                {
                    "role": "user",
                    "content": prompt
                }
            ],
            temperature=0.2,
            max_completion_tokens=4096
        )

        return completion.choices[0].message.content

    except Exception as e:
        print("GROQ API ERROR:", str(e))

        raise HTTPException(
            status_code=503,
            detail=f"Groq AI processing failed: {str(e)}"
        )




# =========================================
# AI CONTRACT SUMMARY FUNCTION
# =========================================

def generate_summary(contract_text):

    prompt = f"""
    You are an AI assistant helping users understand legal contracts.

    Analyze the following contract and provide:

    1. A simple English summary.
    2. Important terms and conditions.
    3. Obligations of each party.
    4. Important dates and financial details.

    Important rules:
    - Use only information present in the contract.
    - Do not invent clauses, dates, or obligations.
    - Clearly distinguish contract facts from possible interpretations.
    - If information is missing, mention that it is not specified.
    - This is informational assistance, not legal advice.

    CONTRACT TEXT:
    {contract_text}
    """

    return ask_ollama(prompt)


# =========================================
# AI RISK DETECTION FUNCTION
# =========================================

def generate_risk_analysis(contract_text):

    prompt = f"""
    You are an AI assistant helping users identify
    potential risks in legal contracts.

    Analyze the following contract and identify:

    1. High-risk clauses.
    2. Medium-risk clauses.
    3. Low-risk clauses.
    4. Unclear or missing contract terms.

    For every risk identified, provide:

    - Risk Level: High, Medium, or Low.
    - Relevant Clause: Quote the actual contract wording.
    - Explanation: Explain the potential problem in simple English.
    - Recommendation: Suggest what the user should clarify or review.

    Important rules:
    - Analyze only the provided contract.
    - Never invent clauses or contract conditions.
    - Separate actual contract wording from your interpretation.
    - Do not declare a clause illegal or unenforceable.
    - If no significant risk is identified, say so.
    - This is informational assistance, not legal advice.

    CONTRACT TEXT:
    {contract_text}
    """

    return ask_ollama(prompt)


# =========================================
# AI IMPORTANT DATES AND OBLIGATIONS
# =========================================

def generate_key_details(contract_text):

    prompt = f"""
    You are an AI assistant helping users extract important
    information from legal contracts.

    Analyze the contract and extract:

    1. Agreement start date.
    2. Agreement end date.
    3. Payment amounts and due dates.
    4. Notice periods.
    5. Important deadlines.
    6. Obligations of each party.
    7. Renewal or termination conditions.

    For each detail:
    - Mention the actual information from the contract.
    - Quote the relevant contract wording wherever possible.
    - Explain it in simple English.
    - Mention "Not specified in the contract" if information is missing.

    Important rules:
    - Use only the provided contract.
    - Never invent dates, amounts, or obligations.
    - Do not assume a deadline if it is not explicitly mentioned.
    - This is informational assistance, not legal advice.

    CONTRACT TEXT:
    {contract_text}
    """

    return ask_ollama(prompt)


# =========================================
# AI ASK YOUR CONTRACT FUNCTION
# =========================================

def answer_contract_question(contract_text, question):

    prompt = f"""
    You are LegalLens, an AI assistant that answers questions
    about legal contracts.

    Answer the user's question using ONLY the provided contract.

    Rules:
    - Give clear and simple answers.
    - Use only facts present in the contract.
    - Never invent dates, amounts, clauses, or obligations.
    - If the answer is not available in the contract,
      clearly say "This information is not specified in the contract."
    - When possible, quote the relevant contract wording.
    - Do not provide legal advice.
    - Do not make assumptions beyond the contract.

    CONTRACT:
    {contract_text}

    USER QUESTION:
    {question}

    ANSWER:
    """

    return ask_ollama(prompt)


# =========================================
# REQUEST MODEL FOR CONTRACT QUESTIONS
# =========================================

class ContractQuestion(BaseModel):
    contract_text: str
    question: str


# =========================================
# ASK YOUR CONTRACT API
# =========================================


class ContractQuestion(BaseModel):
    contract_id: int
    question: str


# =========================================
# ASK YOUR CONTRACT API
# =========================================

@app.post("/ask-contract")
async def ask_contract(
    data: ContractQuestion,
    current_user: User = Depends(get_authenticated_user),
    db: Session = Depends(get_db)
):

    if not data.question.strip():
        raise HTTPException(
            status_code=400,
            detail="Please enter a question."
        )

    # Find the contract belonging to this user
    contract = db.query(Contract).filter(
        Contract.id == data.contract_id,
        Contract.user_id == current_user.id
    ).first()

    if not contract:
        raise HTTPException(
            status_code=404,
            detail="Contract not found."
        )

    # Generate AI answer using stored contract text
    answer = await asyncio.to_thread(
        answer_contract_question,
        contract.extracted_text,
        data.question
    )

    # Save question and answer in SQL database
    chat_message = ChatMessage(
        question=data.question,
        answer=answer,
        user_id=current_user.id,
        contract_id=contract.id
    )

    try:
        db.add(chat_message)
        db.commit()
        db.refresh(chat_message)

    except Exception:
        db.rollback()
        raise HTTPException(
            status_code=500,
            detail="Could not save chat history."
        )

    return {
        "message": "Chat saved successfully!",
        "chat_id": chat_message.id,
        "question": chat_message.question,
        "answer": chat_message.answer
    }



# =========================================
# GET CHAT HISTORY FOR A CONTRACT
# =========================================

@app.get("/chat-history/{contract_id}")
def get_chat_history(
    contract_id: int,
    current_user: User = Depends(get_authenticated_user),
    db: Session = Depends(get_db)
):

    # Verify that this contract belongs to the logged-in user
    contract = db.query(Contract).filter(
        Contract.id == contract_id,
        Contract.user_id == current_user.id
    ).first()

    if not contract:
        raise HTTPException(
            status_code=404,
            detail="Contract not found."
        )

    # Retrieve saved messages
    messages = db.query(ChatMessage).filter(
        ChatMessage.contract_id == contract_id,
        ChatMessage.user_id == current_user.id
    ).order_by(
        ChatMessage.created_at.asc()
    ).all()

    return {
        "contract_id": contract_id,
        "total_messages": len(messages),
        "chat_history": [
            {
                "chat_id": message.id,
                "question": message.question,
                "answer": message.answer,
                "created_at": message.created_at
            }
            for message in messages
        ]
    }



# =========================================
# HOME ROUTE
# =========================================

@app.get("/")
def home():

    return {
        "message": "Welcome to LegalLens!"
    }


# =========================================
# HEALTH CHECK ROUTE
# =========================================

@app.get("/health")
def health():

    return {
        "status": "Backend is working successfully!"
    }


# =========================================
# CONTRACT UPLOAD AND ANALYSIS
# =========================================

@app.post("/upload-contract")
async def upload_contract(
    file: UploadFile = File(...),
    current_user: User = Depends(get_authenticated_user),
    db: Session = Depends(get_db)
):

    filename = (file.filename or "").lower()

    if not filename.endswith((".pdf", ".docx")):

        raise HTTPException(
            status_code=400,
            detail="Only PDF and DOCX files are supported."
        )

    file_bytes = await file.read()

    try:

        # Extract text from PDF
        if filename.endswith(".pdf"):

            pdf = fitz.open(
                stream=file_bytes,
                filetype="pdf"
            )

            extracted_text = ""

            for page in pdf:
                extracted_text += page.get_text() + "\n"

            pdf.close()

        # Extract text from DOCX
        else:

            document = Document(BytesIO(file_bytes))

            extracted_text = "\n".join(
                paragraph.text
                for paragraph in document.paragraphs
            )

        if not extracted_text.strip():

            raise HTTPException(
                status_code=422,
                detail="No readable text found in the document. It may be scanned or empty."
            )

        # Generate AI summary
        summary = await asyncio.to_thread(
            generate_summary,
            extracted_text
        )

        # Generate AI risk analysis
        risk_analysis = await asyncio.to_thread(
            generate_risk_analysis,
            extracted_text
        )

        # Generate important dates and obligations
        key_details = await asyncio.to_thread(
            generate_key_details,
            extracted_text
        )

        # Save contract in database
        new_contract = Contract(
            filename=file.filename or "Unnamed contract",
            extracted_text=extracted_text,
            summary=summary,
            risk_analysis=risk_analysis,
            key_details=key_details,
            user_id=current_user.id
        )

        db.add(new_contract)
        db.commit()
        db.refresh(new_contract)

        return {
            "contract_id": new_contract.id,
            "filename": file.filename,
            "message": "Contract uploaded and analysed successfully!",
            "extracted_text": extracted_text,
            "summary": summary,
            "risk_analysis": risk_analysis,
            "key_details": key_details
        }

    except HTTPException:
        db.rollback()
        raise

    except Exception as e:

        db.rollback()

        raise HTTPException(
            status_code=400,
            detail=f"Unable to process this document: {str(e)}"
        )


# =========================================
# GET ALL CONTRACTS OF LOGGED-IN USER
# =========================================

@app.get("/my-contracts")
def get_my_contracts(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):

    contracts = db.query(Contract).filter(
        Contract.user_id == current_user.id
    ).order_by(
        Contract.created_at.desc()
    ).all()

    return {
        "total_contracts": len(contracts),
        "contracts": [
            {
                "contract_id": contract.id,
                "filename": contract.filename,
                "summary": contract.summary,
                "risk_analysis": contract.risk_analysis,
                "key_details": contract.key_details,
                "created_at": contract.created_at
            }
            for contract in contracts
        ]
    }


# =========================================
# GET ONE SAVED CONTRACT
# =========================================

@app.get("/my-contracts/{contract_id}")
def get_single_contract(
    contract_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):

    contract = db.query(Contract).filter(
        Contract.id == contract_id,
        Contract.user_id == current_user.id
    ).first()

    if contract is None:

        raise HTTPException(
            status_code=404,
            detail="Contract not found."
        )

    return {
        "contract_id": contract.id,
        "filename": contract.filename,
        "extracted_text": contract.extracted_text,
        "summary": contract.summary,
        "risk_analysis": contract.risk_analysis,
        "key_details": contract.key_details,
        "created_at": contract.created_at
    }


# DELETE A SAVED CONTRACT

# DELETE A SAVED CONTRACT
@app.delete("/my-contracts/{contract_id}")
def delete_contract(
    contract_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    contract = db.query(Contract).filter(
        Contract.id == contract_id,
        Contract.user_id == current_user.id
    ).first()

    if contract is None:
        raise HTTPException(
            status_code=404,
            detail="Contract not found."
        )

    try:
        # Delete associated chat history first
        db.query(ChatMessage).filter(
            ChatMessage.contract_id == contract_id,
            ChatMessage.user_id == current_user.id
        ).delete(synchronize_session=False)

        # Delete the contract
        db.delete(contract)
        db.commit()

    except Exception:
        db.rollback()
        raise HTTPException(
            status_code=500,
            detail="Could not delete contract."
        )

    return {
        "message": "Contract and chat history deleted successfully!",
        "contract_id": contract_id
    }



# =========================================
# AGENT API KEY REQUEST MODEL
# =========================================

class AgentAPIKeyRequest(BaseModel):
    key_name: str = "My AI Agent"


# =========================================
# CREATE AI AGENT API KEY
# =========================================

@app.post("/agent-api-keys")
def create_agent_api_key(
    data: AgentAPIKeyRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):

    key_name = data.key_name.strip()

    if not key_name or len(key_name) > 100:
        raise HTTPException(
            status_code=400,
            detail="Key name must contain 1 to 100 characters."
        )

    raw_key, key_hash, key_prefix = generate_agent_api_key()

    new_key = AgentAPIKey(
        user_id=current_user.id,
        key_name=key_name,
        key_hash=key_hash,
        key_prefix=key_prefix,
        is_active=True
    )

    try:
        db.add(new_key)
        db.commit()
        db.refresh(new_key)

    except Exception:
        db.rollback()
        raise HTTPException(
            status_code=500,
            detail="Could not create API key."
        )

    return {
        "message": "API key created successfully!",
        "api_key": raw_key,
        "key_id": new_key.id,
        "key_name": new_key.key_name,
        "warning": "Save this API key securely. It will not be displayed again."
    }




# =========================================
# LIST USER AI AGENT API KEYS
# =========================================

@app.get("/agent-api-keys")
def list_agent_api_keys(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):

    keys = db.query(AgentAPIKey).filter(
        AgentAPIKey.user_id == current_user.id
    ).order_by(
        AgentAPIKey.created_at.desc()
    ).all()

    return {
        "total_keys": len(keys),
        "api_keys": [
            {
                "id": key.id,
                "key_name": key.key_name,
                "key_prefix": key.key_prefix,
                "is_active": key.is_active,
                "created_at": key.created_at
            }
            for key in keys
        ]
    }




# =========================================
# REVOKE AI AGENT API KEY
# =========================================

@app.delete("/agent-api-keys/{key_id}")
def revoke_agent_api_key(
    key_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):

    stored_key = db.query(AgentAPIKey).filter(
        AgentAPIKey.id == key_id,
        AgentAPIKey.user_id == current_user.id
    ).first()

    if not stored_key:
        raise HTTPException(
            status_code=404,
            detail="API key not found."
        )

    if not stored_key.is_active:
        raise HTTPException(
            status_code=400,
            detail="API key is already revoked."
        )

    stored_key.is_active = False

    db.commit()

    return {
        "message": "API key revoked successfully!",
        "key_id": stored_key.id
    }



# =========================================
# USER REGISTRATION REQUEST MODEL
# =========================================

class UserRegister(BaseModel):
    full_name: str
    email: str
    password: str


# =========================================
# USER REGISTRATION API
# =========================================

@app.post("/register")
def register_user(
    user_data: UserRegister,
    db: Session = Depends(get_db)
):

    if not user_data.full_name.strip() or not user_data.email.strip():
        raise HTTPException(
            status_code=400,
            detail="Name and email are required."
        )

    if len(user_data.password) < 8:
        raise HTTPException(
            status_code=400,
            detail="Password must contain at least 8 characters."
        )

    existing_user = db.query(User).filter(
        User.email == user_data.email
    ).first()

    if existing_user:

        raise HTTPException(
            status_code=400,
            detail="Email is already registered"
        )

    hashed_password = password_hash.hash(
        user_data.password
    )

    new_user = User(
        full_name=user_data.full_name,
        email=user_data.email,
        hashed_password=hashed_password
    )

    db.add(new_user)
    db.commit()
    db.refresh(new_user)

    return {
        "message": "Account created successfully!",
        "user": {
            "id": new_user.id,
            "full_name": new_user.full_name,
            "email": new_user.email
        }
    }


# =========================================
# USER LOGIN REQUEST MODEL
# =========================================

class UserLogin(BaseModel):
    email: str
    password: str


# =========================================
# USER LOGIN API
# =========================================

@app.post("/login")
def login_user(
    user_data: UserLogin,
    db: Session = Depends(get_db)
):

    user = db.query(User).filter(
        User.email == user_data.email
    ).first()

    if not user:

        raise HTTPException(
            status_code=401,
            detail="Invalid email or password"
        )

    if not password_hash.verify(
        user_data.password,
        user.hashed_password
    ):

        raise HTTPException(
            status_code=401,
            detail="Invalid email or password"
        )

    access_token = create_access_token(
        data={"sub": str(user.id)}
    )

    return {
        "message": "Login successful!",
        "access_token": access_token,
        "token_type": "bearer",
        "user": {
            "id": user.id,
            "full_name": user.full_name,
            "email": user.email
        }
    }


# =========================================
# GET CURRENT LOGGED-IN USER
# =========================================

@app.get("/me")
def get_my_account(
    current_user: User = Depends(get_current_user)
):

    return {
        "id": current_user.id,
        "full_name": current_user.full_name,
        "email": current_user.email
    }

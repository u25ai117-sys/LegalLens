
from sqlalchemy import Column, ForeignKey, Integer, String, DateTime, Text, Boolean
from sqlalchemy.sql import func

from database import Base


# Users database table
class User(Base):

    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)

    full_name = Column(String(100), nullable=False)

    email = Column(String(255), unique=True, index=True, nullable=False)

    hashed_password = Column(String(255), nullable=False)

    created_at = Column(DateTime(timezone=True), server_default=func.now())


# Contracts database table
class Contract(Base):

    __tablename__ = "contracts"

    id = Column(Integer, primary_key=True, index=True)

    filename = Column(String(255), nullable=False)

    extracted_text = Column(Text, nullable=False)

    summary = Column(Text, nullable=False)

    risk_analysis = Column(Text, nullable=False)

    key_details = Column(Text, nullable=False)

    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)

    created_at = Column(DateTime(timezone=True), server_default=func.now())


# Chat Messages database table
class ChatMessage(Base):

    __tablename__ = "chat_messages"

    id = Column(Integer, primary_key=True, index=True)

    question = Column(Text, nullable=False)

    answer = Column(Text, nullable=False)

    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)

    contract_id = Column(Integer, ForeignKey("contracts.id"), nullable=False)

    created_at = Column(DateTime(timezone=True), server_default=func.now())


# AI Agent API Keys database table
class AgentAPIKey(Base):

    __tablename__ = "agent_api_keys"

    id = Column(Integer, primary_key=True, index=True)

    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)

    key_name = Column(String(100), nullable=False, default="My AI Agent")

    key_hash = Column(String(64), unique=True, index=True, nullable=False)

    key_prefix = Column(String(16), nullable=False)

    is_active = Column(Boolean, default=True, nullable=False)

    created_at = Column(DateTime(timezone=True), server_default=func.now())
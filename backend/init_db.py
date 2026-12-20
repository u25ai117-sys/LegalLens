from database import engine, Base
from models import User, Contract, ChatMessage

# Create all database tables
Base.metadata.create_all(bind=engine)

print("LegalLens database tables created successfully!")
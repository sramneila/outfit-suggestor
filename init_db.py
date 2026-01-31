import os
import sys
from app import app, db
from models import User, UserPreference
from sqlalchemy.exc import SQLAlchemyError

def init_database():
    """Initialize the database with tables and default data if needed"""
    print("Initializing database...")
    
    try:
        # Create database file if it doesn't exist
        db_path = os.path.join(os.getcwd(), 'fashionsta.db')
        db_exists = os.path.exists(db_path)
        
        with app.app_context():
            # Create all tables
            db.create_all()
            print("Database tables created successfully.")
            
            # If database is new, add default admin user
            if not db_exists:
                print("Creating default admin user...")
                
                # Check if admin user already exists
                existing_admin = User.query.filter_by(username="admin").first()
                if existing_admin:
                    print("Admin user already exists.")
                else:
                    admin = User(username="admin", email="admin@fashionsta.com")
                    admin.set_password("admin123")
                    db.session.add(admin)
                    db.session.commit()
                    
                    # Create default preferences for admin
                    admin_user = User.query.filter_by(username="admin").first()
                    if admin_user:
                        preferences = UserPreference(user_id=admin_user.id)
                        db.session.add(preferences)
                        db.session.commit()
                        print("Default admin user created.")
                    else:
                        print("Failed to create admin user preferences.")
            
            print("Database initialization complete.")
    except SQLAlchemyError as e:
        print(f"Database error: {e}")
        sys.exit(1)
    except Exception as e:
        print(f"Error initializing database: {e}")
        sys.exit(1)

if __name__ == "__main__":
    init_database()
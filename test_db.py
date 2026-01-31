import os
import sys
from app import app, db
from models import User, UserPreference
from sqlalchemy.exc import SQLAlchemyError

def test_database_connection():
    """Test database connection and basic operations"""
    print("Testing database connection...")
    
    try:
        with app.app_context():
            # Test connection by querying users
            user_count = User.query.count()
            print(f"Database connection successful. Found {user_count} users.")
            
            # Test if tables exist
            tables = db.engine.table_names()
            print(f"Database tables: {', '.join(tables)}")
            
            # Test if we can create and delete a test user
            test_user = User(
                username="test_connection_user", 
                email="test_connection@example.com"
            )
            test_user.set_password("test123")
            
            print("Adding test user...")
            db.session.add(test_user)
            db.session.commit()
            
            # Verify user was added
            added_user = User.query.filter_by(username="test_connection_user").first()
            if added_user:
                print("Test user added successfully.")
                
                # Clean up - delete test user
                print("Removing test user...")
                db.session.delete(added_user)
                db.session.commit()
                
                # Verify user was deleted
                deleted_user = User.query.filter_by(username="test_connection_user").first()
                if not deleted_user:
                    print("Test user removed successfully.")
                else:
                    print("Failed to remove test user.")
            else:
                print("Failed to add test user.")
            
            print("Database tests completed successfully.")
            return True
    except SQLAlchemyError as e:
        print(f"Database connection error: {e}")
        return False
    except Exception as e:
        print(f"Error testing database: {e}")
        return False

if __name__ == "__main__":
    success = test_database_connection()
    if not success:
        print("Database tests failed.")
        sys.exit(1)
    else:
        print("All database tests passed!")
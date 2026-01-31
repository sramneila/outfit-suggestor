import os
import base64
import json
import uuid
import numpy as np
import cv2
from datetime import datetime
from flask import Flask, render_template, redirect, url_for, flash, request, jsonify, session, send_from_directory
from flask_login import LoginManager, login_user, login_required, logout_user, current_user
from werkzeug.utils import secure_filename
from models import db, User, UserPreference, AnalysisResult, Recommendation
from forms import RegistrationForm, LoginForm, UploadImageForm, ProfileForm
import pandas as pd

# AI/ML imports
from deepface import DeepFace
import mediapipe as mp
import insightface

# Initialize Flask app
app = Flask(__name__)
app.config['SECRET_KEY'] = 'fashionsta_secret_key_2023'
app.config['SQLALCHEMY_DATABASE_URI'] = 'sqlite:///fashionsta.db'
app.config['SQLALCHEMY_TRACK_MODIFICATIONS'] = False
app.config['UPLOAD_FOLDER'] = os.path.join(os.getcwd(), 'static', 'uploads')
app.config['MAX_CONTENT_LENGTH'] = 16 * 1024 * 1024
app.config['ALLOWED_EXTENSIONS'] = {'png', 'jpg', 'jpeg'}

# Setup Flask-Login
login_manager = LoginManager(app)
login_manager.login_view = 'login'
login_manager.login_message_category = 'info'
db.init_app(app)

# Create upload directory if it doesn’t exist
os.makedirs(app.config['UPLOAD_FOLDER'], exist_ok=True)

# Create DB tables
with app.app_context():
    try:
        db.create_all()
        print("Database tables created successfully")
    except Exception as e:
        print(f"Error creating database tables: {e}")

# Load AI models
mp_face_mesh = mp.solutions.face_mesh
face_mesh = mp_face_mesh.FaceMesh(static_image_mode=True, max_num_faces=1, min_detection_confidence=0.5)

insightface_model = None
def get_insightface_model():
    global insightface_model
    if insightface_model is None:
        try:
            insightface_model = insightface.app.FaceAnalysis()
            # Use CPU provider (ctx_id=-1) instead of GPU (ctx_id=0) to avoid CUDA errors
            insightface_model.prepare(ctx_id=-1, det_size=(640, 640))
            print("InsightFace model initialized successfully with CPU provider")
        except Exception as e:
            print(f"Error initializing InsightFace model: {e}")
            return None
    return insightface_model

# Load CSV datasets
def load_data():
    try:
        outfits_df = pd.read_csv('data/outfits.csv')
        accessories_df = pd.read_csv('data/accessories.csv')
        skin_tone_df = pd.read_csv('data/skin_tone_palette.csv')
        fragrance_df = pd.read_csv('data/fragrance_suggestions.csv')
        return {
            'outfits': outfits_df,
            'accessories': accessories_df,
            'skin_tone': skin_tone_df,
            'fragrance': fragrance_df
        }
    except Exception as e:
        print(f"Error loading data: {e}")
        return {
            'outfits': pd.DataFrame(),
            'accessories': pd.DataFrame(),
            'skin_tone': pd.DataFrame(),
            'fragrance': pd.DataFrame()
        }

data_cache = None
def get_data():
    global data_cache
    if data_cache is None:
        data_cache = load_data()
    return data_cache

def allowed_file(filename):
    return '.' in filename and filename.rsplit('.', 1)[1].lower() in app.config['ALLOWED_EXTENSIONS']

@login_manager.user_loader
def load_user(user_id):
    return User.query.get(int(user_id))

@app.context_processor
def inject_now():
    return {'now': datetime.now()}

@app.route('/')
def index():
    return render_template('index.html')

# Additional routes
@app.route('/about')
def about():
    return render_template('about.html')

@app.route('/contact')
def contact():
    return render_template('contact.html')

@app.route('/terms')
def terms():
    return render_template('terms.html')

@app.route('/test_fragrances')
def test_fragrances():
    return render_template('test_fragrances.html')

@app.route('/api/test_fragrances', methods=['POST'])
def api_test_fragrances():
    try:
        data = request.json
        if not data:
            return jsonify({'success': False, 'error': 'No data provided'}), 400
            
        analysis = data.get('analysis')
        occasion = data.get('occasion', '')
        scent_preference = data.get('scent', '')
        
        print(f"Test fragrances request - Analysis: {analysis}, Occasion: {occasion}, Scent: {scent_preference}")
        
        if not analysis:
            return jsonify({'success': False, 'error': 'No analysis data provided'}), 400
            
        # Get recommendations
        recommendations = get_recommendations(analysis, occasion=occasion, scent_preference=scent_preference)
        
        # Make sure we have fragrance recommendations
        if not recommendations.get('fragrances'):
            print("WARNING: No fragrance recommendations found, adding defaults")
            recommendations['fragrances'] = [
                {
                    'recommended_fragrance': 'Emergency Default Fragrance',
                    'occasion': 'everyday',
                    'scent_profile': 'Fresh and clean',
                    'smell_preference': 'fresh'
                }
            ]
        
        # Log the recommendations for debugging
        print("Final recommendations:")
        for category, items in recommendations.items():
            print(f"- {category}: {len(items) if isinstance(items, list) else 'Not a list'}")
            if category == 'fragrances':
                for i, item in enumerate(items):
                    print(f"  Fragrance {i+1}: {item.get('recommended_fragrance')}")
        
        return jsonify({
            'success': True,
            'recommendations': recommendations
        })
    except Exception as e:
        print(f"Error in test fragrances API: {e}")
        import traceback
        traceback.print_exc()
        return jsonify({'success': False, 'error': str(e)}), 500

@app.route('/register', methods=['GET', 'POST'])
def register():
    if current_user.is_authenticated:
        return redirect(url_for('profile'))
        
    form = RegistrationForm()
    if form.validate_on_submit():
        try:
            # Check if username or email already exists
            if User.query.filter_by(username=form.username.data).first():
                flash('Username already exists. Please choose a different one.', 'error')
                return render_template('register.html', form=form)
                
            if User.query.filter_by(email=form.email.data).first():
                flash('Email already registered. Please use a different email or login.', 'error')
                return render_template('register.html', form=form)
                
            user = User(username=form.username.data, email=form.email.data)
            user.set_password(form.password.data)
            db.session.add(user)
            db.session.commit()
            
            # Create default user preferences
            preferences = UserPreference(user_id=user.id)
            db.session.add(preferences)
            db.session.commit()
            
            flash('Registration successful! Please log in.', 'success')
            return redirect(url_for('login'))
        except Exception as e:
            db.session.rollback()
            flash('Registration failed. Please try again.', 'error')
            print(f"Registration error: {e}")
            return render_template('register.html', form=form)
    return render_template('register.html', form=form)

@app.route('/login', methods=['GET', 'POST'])
def login():
    if current_user.is_authenticated:
        return redirect(url_for('profile'))
        
    form = LoginForm()
    if form.validate_on_submit():
        try:
            user = User.query.filter_by(username=form.username.data).first()
            if user and user.check_password(form.password.data):
                login_user(user, remember=form.remember_me.data)
                
                # Update last login time
                user.last_login = datetime.utcnow()
                db.session.commit()
                
                next_page = request.args.get('next')
                flash('Logged in successfully.', 'success')
                return redirect(next_page or url_for('profile'))
            else:
                flash('Invalid username or password.', 'error')
        except Exception as e:
            flash('Login failed. Please try again.', 'error')
            print(f"Login error: {e}")
    return render_template('login.html', form=form)

@app.route('/logout')
@login_required
def logout():
    logout_user()
    flash('You have been logged out.', 'success')
    return redirect(url_for('index'))

@app.route('/profile', methods=['GET', 'POST'])
@login_required
def profile():
    form = ProfileForm()
    
    # Get user's previous analysis results
    analysis_results = AnalysisResult.query.filter_by(user_id=current_user.id).order_by(AnalysisResult.created_at.desc()).limit(5).all()
    
    # Get user's saved recommendations
    recommendations = Recommendation.query.filter_by(user_id=current_user.id).order_by(Recommendation.created_at.desc()).limit(10).all()
    
    if form.validate_on_submit():
        # Update user preferences
        preferences = UserPreference.query.filter_by(user_id=current_user.id).first()
        if not preferences:
            preferences = UserPreference(user_id=current_user.id)
            db.session.add(preferences)
        
        preferences.preferred_style = form.preferred_style.data
        preferences.favorite_colors = json.dumps(form.favorite_colors.data) if isinstance(form.favorite_colors.data, list) else form.favorite_colors.data
        preferences.preferred_occasions = json.dumps(form.preferred_occasions.data) if isinstance(form.preferred_occasions.data, list) else form.preferred_occasions.data
        
        # Update user profile
        current_user.full_name = form.full_name.data
        
        # Handle profile picture upload
        if form.profile_picture.data:
            file = form.profile_picture.data
            if file and allowed_file(file.filename):
                filename = secure_filename(f"{current_user.username}_{uuid.uuid4().hex}.jpg")
                filepath = os.path.join(app.config['UPLOAD_FOLDER'], filename)
                file.save(filepath)
                current_user.profile_picture = filename
        
        db.session.commit()
        flash('Profile updated successfully!', 'success')
        return redirect(url_for('profile'))
    
    # Pre-populate form with existing data
    if request.method == 'GET':
        preferences = UserPreference.query.filter_by(user_id=current_user.id).first()
        if preferences:
            form.preferred_style.data = preferences.preferred_style
            form.favorite_colors.data = preferences.favorite_colors
            form.preferred_occasions.data = preferences.preferred_occasions
        
        form.full_name.data = current_user.full_name
    
    return render_template('profile.html', 
                          user=current_user, 
                          form=form, 
                          analysis_results=analysis_results,
                          recommendations=recommendations)

@app.route('/analyze', methods=['POST'])
def analyze():
    """API endpoint to process an image and generate frontend display results after backend analysis"""
    if request.method == 'POST':
        # Start timing the analysis process
        start_time = datetime.now()
        
        try:
            # Check if the post request has the file part
            if 'image' not in request.files and 'imageData' not in request.form:
                return jsonify({'success': False, 'error': 'No image provided'}), 400
            
            filepath = None
            filename = None
            
            # Process uploaded file
            if 'image' in request.files:
                file = request.files['image']
                if file.filename == '':
                    return jsonify({'success': False, 'error': 'No selected file'}), 400
                    
                if file and allowed_file(file.filename):
                    # Generate a unique filename to prevent collisions
                    filename = secure_filename(f"{uuid.uuid4().hex}_{file.filename}")
                    filepath = os.path.join(app.config['UPLOAD_FOLDER'], filename)
                    file.save(filepath)
                    print(f"Saved uploaded file to {filepath}")
                else:
                    return jsonify({'success': False, 'error': 'File type not allowed. Please use JPG, JPEG or PNG images.'}), 400
            else:
                # Handle base64 image data from webcam
                try:
                    image_data = request.form['imageData']
                    # Remove the data URL prefix if present
                    if 'data:image' in image_data:
                        image_data = image_data.split(',')[1]
                    
                    # Decode base64 data
                    image_bytes = base64.b64decode(image_data)
                    filename = f"{uuid.uuid4().hex}.jpg"
                    filepath = os.path.join(app.config['UPLOAD_FOLDER'], filename)
                    
                    # Save the image
                    with open(filepath, 'wb') as f:
                        f.write(image_bytes)
                    print(f"Saved webcam image to {filepath}")
                except Exception as e:
                    print(f"Error processing image data: {e}")
                    return jsonify({'success': False, 'error': f'Error processing image: {str(e)}'}), 400
            
            # Verify the image file exists and is readable
            if not os.path.exists(filepath) or not os.access(filepath, os.R_OK):
                return jsonify({'success': False, 'error': 'Unable to access the uploaded image file'}), 400
                
            # Get additional parameters from the request
            occasion = request.form.get('occasion', '')
            scent_preference = request.form.get('scent', '')
            
            print(f"Analysis request - Occasion: {occasion}, Scent preference: {scent_preference}")
            
            # Analyze the image
            print("Starting image analysis...")
            analysis_result = analyze_image(filepath)
            
            if not analysis_result:
                return jsonify({'success': False, 'error': 'Failed to analyze image'}), 500
                
            print(f"Analysis completed successfully")
            
            # Add user info if logged in
            if current_user.is_authenticated:
                try:
                    # Save analysis result to database
                    result = AnalysisResult(
                        user_id=current_user.id,
                        image_path=filename,
                        gender=analysis_result['gender'],
                        face_shape=analysis_result['face_shape'],
                        skin_tone=analysis_result['skin_tone'],
                        analysis_data=json.dumps(analysis_result)
                    )
                    db.session.add(result)
                    db.session.commit()
                    print(f"Saved analysis result to database for user {current_user.username}")
                except Exception as e:
                    print(f"Error saving to database: {e}")
                    # Continue even if database save fails
            
            # Get recommendations based on analysis
            print("Generating recommendations...")
            recommendations = get_recommendations(
                analysis_result, 
                occasion=occasion,
                scent_preference=scent_preference
            )
            
            if not recommendations:
                return jsonify({'success': False, 'error': 'Failed to generate recommendations'}), 500
                
            # Make sure we have fragrance recommendations
            if not recommendations.get('fragrances'):
                print("WARNING: No fragrance recommendations found, adding defaults")
                recommendations['fragrances'] = [
                    {
                        'recommended_fragrance': 'Emergency Default Fragrance',
                        'occasion': 'everyday',
                        'scent_profile': 'Fresh and clean',
                        'smell_preference': 'fresh'
                    }
                ]
            
            # Log the recommendations for debugging
            print("Final recommendations:")
            for category, items in recommendations.items():
                print(f"- {category}: {len(items) if isinstance(items, list) else 'Not a list'}")
                if category == 'fragrances':
                    for i, item in enumerate(items):
                        print(f"  Fragrance {i+1}: {item.get('recommended_fragrance')}")
            
            # Calculate processing time
            processing_time = (datetime.now() - start_time).total_seconds()
            
            # Combine results
            response = {
                'success': True,
                'analysis': analysis_result,
                'recommendations': recommendations,
                'image_url': url_for('static', filename=f'uploads/{filename}'),
                'processing_time': processing_time
            }
            
            print(f"Analysis completed in {processing_time:.2f} seconds")
            
            # Convert to JSON string and back to ensure serialization works
            try:
                json_str = json.dumps(response)
                json_obj = json.loads(json_str)
                print(f"Response successfully serialized, size: {len(json_str)} bytes")
            except Exception as e:
                print(f"Warning: Response serialization test failed: {e}")
                # If serialization fails, use default values
                response = {
                    'success': True,
                    'analysis': get_default_analysis(),
                    'recommendations': get_default_recommendations(occasion),
                    'image_url': url_for('static', filename=f'uploads/{filename}'),
                    'processing_time': processing_time
                }
            
            # Ensure the response is properly formatted for the frontend
            return jsonify(response)
            
        except Exception as e:
            import traceback
            error_traceback = traceback.format_exc()
            print(f"Analysis failed: {str(e)}")
            print(error_traceback)
            
            # Log detailed error information
            app.logger.error(f"Analysis failed: {str(e)}")
            app.logger.error(error_traceback)
            
            # Check for specific error types to provide better error messages
            error_message = "An error occurred during analysis. Please try again with a different image."
            technical_details = str(e)
            
            if "DeepFace" in str(e):
                error_message = "Face detection failed. Please try a clearer image with a visible face."
            elif "MediaPipe" in str(e):
                error_message = "Face shape analysis failed. Please try a different image with a clearer view of your face."
            elif "InsightFace" in str(e):
                error_message = "Advanced face analysis failed. Please try a different image."
            elif "No face" in str(e) or "face could not" in str(e).lower():
                error_message = "No face detected in the image. Please try a different photo with a clear view of your face."
            
            # Return a proper error response that the frontend can handle
            # Still using 200 status code but with clear error flag and message
            return jsonify({
                'success': False,
                'error': error_message,
                'technical_details': technical_details
            }), 200
    
    return jsonify({'success': False, 'error': 'Invalid request method. Use POST to analyze images.'}), 400

@app.route('/save_recommendation', methods=['POST'])
@login_required
def save_recommendation():
    """Save a recommendation to user's profile"""
    try:
        data = request.json
        recommendation = Recommendation(
            user_id=current_user.id,
            outfit_link=data.get('outfit_link', ''),
            accessory_link=data.get('accessory_link', ''),
            fragrance=data.get('fragrance', ''),
            occasion=data.get('occasion', ''),
            confidence_score=float(data.get('confidence_score', 0.0)),
            recommendation_data=json.dumps(data)
        )
        db.session.add(recommendation)
        db.session.commit()
        return jsonify({'success': True, 'id': recommendation.id})
    except Exception as e:
        return jsonify({'error': f'Failed to save: {str(e)}'}), 500

@app.route('/delete_recommendation/<int:recommendation_id>', methods=['POST'])
@login_required
def delete_recommendation(recommendation_id):
    """Delete a saved recommendation"""
    recommendation = Recommendation.query.get_or_404(recommendation_id)
    if recommendation.user_id != current_user.id:
        return jsonify({'error': 'Unauthorized'}), 403
    
    db.session.delete(recommendation)
    db.session.commit()
    return jsonify({'success': True})

def analyze_image(image_path):
    """
    Analyze an image using DeepFace, MediaPipe, and InsightFace for real-time processing
    
    Args:
        image_path: Path to the image file
        
    Returns:
        dict: Analysis results including gender, face shape, skin tone, etc.
    """
    try:
        # Verify the image file exists
        if not os.path.exists(image_path):
            print(f"Error: Image file not found at {image_path}")
            app.logger.error(f"Error: Image file not found at {image_path}")
            return get_default_analysis()
        
        # Read the image
        try:
            img = cv2.imread(image_path)
            if img is None:
                print(f"Error: Could not read image file at {image_path}")
                app.logger.error(f"Error: Could not read image file at {image_path}")
                return get_default_analysis()
        except Exception as e:
            print(f"Error reading image with OpenCV: {e}")
            app.logger.error(f"Error reading image with OpenCV: {e}")
            return get_default_analysis()
        
        # Check if image is valid
        if img.size == 0 or img.shape[0] == 0 or img.shape[1] == 0:
            print("Error: Invalid image dimensions")
            app.logger.error("Error: Invalid image dimensions")
            return get_default_analysis()
            
        # Check if image is too small
        if img.shape[0] < 100 or img.shape[1] < 100:
            print(f"Error: Image too small ({img.shape[1]}x{img.shape[0]}), minimum 100x100 required")
            app.logger.error(f"Error: Image too small ({img.shape[1]}x{img.shape[0]}), minimum 100x100 required")
            return get_default_analysis()
        
        # Convert to RGB for models
        img_rgb = cv2.cvtColor(img, cv2.COLOR_BGR2RGB)
        
        # Initialize default values
        gender = "neutral"
        gender_confidence = 0.0
        face_shape = "oval"
        skin_tone = "medium"
        age = 25
        
        # 1. Gender detection with DeepFace
        try:
            print("Starting gender detection with DeepFace...")
            app.logger.info("Starting gender detection with DeepFace...")
            
            # Try with different detector backends if one fails
            detector_backends = ['opencv', 'ssd', 'mtcnn', 'retinaface']
            gender_analysis = None
            
            for backend in detector_backends:
                try:
                    print(f"Trying DeepFace with {backend} backend...")
                    app.logger.info(f"Trying DeepFace with {backend} backend...")
                    
                    gender_analysis = DeepFace.analyze(
                        img_path=image_path, 
                        actions=['gender'], 
                        enforce_detection=False,
                        detector_backend=backend
                    )
                    
                    if gender_analysis and len(gender_analysis) > 0:
                        print(f"Successfully detected face using {backend} backend")
                        app.logger.info(f"Successfully detected face using {backend} backend")
                        break
                except Exception as backend_error:
                    print(f"DeepFace {backend} backend failed: {backend_error}")
                    app.logger.warning(f"DeepFace {backend} backend failed: {backend_error}")
                    continue
            
            if gender_analysis and len(gender_analysis) > 0:
                # Use the gender with higher confidence
                gender = gender_analysis[0]['dominant_gender']
                gender_confidence = gender_analysis[0]['gender'][gender]
                print(f"Gender detected: {gender} with confidence {gender_confidence:.2f}")
                app.logger.info(f"Gender detected: {gender} with confidence {gender_confidence:.2f}")
            else:
                print("DeepFace did not return valid gender analysis")
                app.logger.warning("DeepFace did not return valid gender analysis")
        except Exception as e:
            print(f"DeepFace gender detection error: {e}")
            app.logger.error(f"DeepFace gender detection error: {e}")
            print("Using default gender: neutral")
        
        # 2. Face shape detection with MediaPipe
        try:
            print("Starting face shape detection with MediaPipe...")
            results = face_mesh.process(img_rgb)
            if results and results.multi_face_landmarks and len(results.multi_face_landmarks) > 0:
                face_landmarks = results.multi_face_landmarks[0]
                face_shape = detect_face_shape(face_landmarks, img.shape)
                print(f"Face shape detected: {face_shape}")
            else:
                print("No face landmarks detected, using default face shape: oval")
        except Exception as e:
            print(f"MediaPipe face shape detection error: {e}")
            print("Using default face shape: oval")
        
        # 3. Simplified skin tone detection
        try:
            print("Starting skin tone detection...")
            # Convert to YCrCb color space for better skin detection
            img_ycrcb = cv2.cvtColor(img_rgb, cv2.COLOR_RGB2YCrCb)
            
            # Define skin color range in YCrCb
            lower_ycrcb = np.array([0, 135, 85], dtype=np.uint8)
            upper_ycrcb = np.array([255, 180, 135], dtype=np.uint8)
            
            # Create mask
            skin_mask = cv2.inRange(img_ycrcb, lower_ycrcb, upper_ycrcb)
            
            # Apply mask to get only skin pixels
            skin_pixels = cv2.bitwise_and(img_rgb, img_rgb, mask=skin_mask)
            
            # Calculate average color of skin pixels
            total_pixels = np.sum(skin_mask > 0)
            if total_pixels > 0:
                r_avg = np.sum(skin_pixels[:,:,0]) / total_pixels
                g_avg = np.sum(skin_pixels[:,:,1]) / total_pixels
                b_avg = np.sum(skin_pixels[:,:,2]) / total_pixels
                
                # Simple classification based on brightness
                brightness = (r_avg + g_avg + b_avg) / 3
                
                if brightness > 200:
                    skin_tone = "fair"
                elif brightness > 170:
                    skin_tone = "medium"
                elif brightness > 120:
                    skin_tone = "olive"
                else:
                    skin_tone = "dark"
                    
                print(f"Skin tone detected: {skin_tone} (brightness: {brightness:.1f})")
            else:
                print("No skin detected, using default skin tone: medium")
        except Exception as e:
            print(f"Skin tone detection error: {e}")
            print("Using default skin tone: medium")
        
        # 4. Age detection with InsightFace (optional)
        try:
            print("Starting age detection with InsightFace...")
            model = get_insightface_model()
            if model:
                try:
                    faces = model.get(img_rgb)
                    
                    if faces and len(faces) > 0:
                        face = faces[0]
                        if hasattr(face, 'age'):
                            age = int(face.age)
                            print(f"Age detected: {age}")
                        else:
                            print("Face detected but no age attribute, using default age: 25")
                    else:
                        print("No faces detected by InsightFace, using default age: 25")
                except Exception as e:
                    print(f"Error during face detection with InsightFace: {e}")
                    print("Using default age: 25")
            else:
                print("InsightFace model not initialized, using default age: 25")
        except Exception as e:
            print(f"InsightFace age detection error: {e}")
            print("Using default age: 25")
        
        # Generate color palette based on skin tone
        color_palette = generate_color_palette(skin_tone)
        
        # Get palette description from dataset
        palette_description = "Balanced undertone suitable for all palettes"
        try:
            # Get data from cache
            data = get_data()
            if data and 'skin_tone' in data and not data['skin_tone'].empty:
                skin_tone_df = data['skin_tone']
                
                # Filter by skin tone
                palette_filter = (skin_tone_df['skin_tone'] == skin_tone)
                
                # Add gender filter if available
                if 'gender' in skin_tone_df.columns:
                    palette_filter &= (
                        (skin_tone_df['gender'] == gender) | 
                        (skin_tone_df['gender'] == 'other')
                    )
                
                palette_info = skin_tone_df[palette_filter]
                
                # If no matches, use just skin tone
                if len(palette_info) == 0:
                    palette_info = skin_tone_df[skin_tone_df['skin_tone'] == skin_tone]
                
                # If still no matches, use any skin tone info
                if len(palette_info) == 0:
                    palette_info = skin_tone_df
                
                # Get palette description
                if len(palette_info) > 0 and 'description' in palette_info.columns:
                    palette_description = palette_info.iloc[0]['description']
                    print(f"Found color palette description: {palette_description}")
            else:
                print("Skin tone dataset not available, using default palette description")
        except Exception as e:
            print(f"Error getting palette description: {e}")
        
        # Combine all results
        analysis_result = {
            "gender": gender,
            "gender_confidence": float(gender_confidence),
            "face_shape": face_shape,
            "skin_tone": skin_tone,
            "age": age,
            "color_palette": color_palette,
            "palette_description": palette_description,
            "analysis_timestamp": datetime.utcnow().isoformat()
        }
        
        print(f"Analysis complete: {json.dumps(analysis_result, indent=2)}")
        return analysis_result
        
    except Exception as e:
        print(f"Critical error in analyze_image: {e}")
        import traceback
        traceback.print_exc()
        return get_default_analysis()

def get_default_analysis():
    """Return failure values when analysis fails"""
    print("Analysis failed, returning failure values")
    
    # Get default color palette
    default_palette = generate_color_palette("neutral")
    
    return {
        "gender": "failed",
        "gender_confidence": 0.0,
        "face_shape": "failed",
        "skin_tone": "failed",
        "age": 0,
        "color_palette": default_palette,
        "palette_description": "Default palette for failed analysis",
        "analysis_timestamp": datetime.utcnow().isoformat(),
        "is_default": True,
        "analysis_failed": True
    }

def detect_face_shape(landmarks, img_shape):
    """
    Determine face shape from facial landmarks using MediaPipe
    
    Args:
        landmarks: MediaPipe face landmarks
        img_shape: Shape of the image
        
    Returns:
        str: Detected face shape (oval, round, heart, square, diamond)
    """
    try:
        # Extract key points for face shape analysis
        points = []
        for landmark in landmarks.landmark:
            x = int(landmark.x * img_shape[1])
            y = int(landmark.y * img_shape[0])
            points.append((x, y))
        
        # Convert to numpy array for easier calculations
        points = np.array(points)
        
        # Key facial measurements using MediaPipe landmark indices
        # Use try/except for each measurement to handle potential index errors
        
        try:
            # Forehead width (between temples)
            forehead_width = np.linalg.norm(points[93] - points[323])
        except (IndexError, KeyError):
            forehead_width = img_shape[1] * 0.3  # Fallback to 30% of image width
            
        try:
            # Cheekbone width (between cheekbones)
            cheekbone_width = np.linalg.norm(points[123] - points[352])
        except (IndexError, KeyError):
            cheekbone_width = img_shape[1] * 0.35  # Fallback to 35% of image width
            
        try:
            # Jawline width (between jaw angles)
            jawline_width = np.linalg.norm(points[58] - points[288])
        except (IndexError, KeyError):
            jawline_width = img_shape[1] * 0.3  # Fallback to 30% of image width
            
        try:
            # Face length (from forehead to chin)
            face_length = np.linalg.norm(points[10] - points[152])
        except (IndexError, KeyError):
            face_length = img_shape[0] * 0.5  # Fallback to 50% of image height
        
        # Calculate ratios for classification
        face_width_ratio = cheekbone_width / jawline_width if jawline_width > 0 else 1.0
        face_length_ratio = face_length / cheekbone_width if cheekbone_width > 0 else 1.5
        forehead_jaw_ratio = forehead_width / jawline_width if jawline_width > 0 else 1.0
        
        print(f"Face measurements - Length: {face_length:.1f}, Cheekbone width: {cheekbone_width:.1f}, " +
              f"Jawline width: {jawline_width:.1f}, Forehead width: {forehead_width:.1f}")
        print(f"Face ratios - Length/Width: {face_length_ratio:.2f}, Forehead/Jaw: {forehead_jaw_ratio:.2f}")
        
        # Simplified classification based on facial proportions
        if face_length_ratio > 1.75:
            # Oblong face: longer than wide
            return "oblong"
        elif face_length_ratio < 1.2 and face_width_ratio > 1.1:
            # Round face: nearly equal in length and width
            return "round"
        elif forehead_jaw_ratio < 0.8:
            # Triangle face: narrow forehead, wide jaw
            return "triangle"
        elif forehead_jaw_ratio > 1.2:
            # Heart: wide forehead, narrow jaw
            return "heart"
        elif face_width_ratio > 1.15:
            # Diamond face: wide cheekbones, narrow forehead and jawline
            return "diamond"
        elif face_length_ratio < 1.5 and face_width_ratio < 1.1 and forehead_jaw_ratio < 1.1:
            # Square face: similar width measurements
            return "square"
        else:
            # Oval face: balanced proportions
            return "oval"
    except Exception as e:
        print(f"Error in face shape detection: {e}")
        return "oval"  # Default to oval if any error occurs

def detect_skin_tone(img_rgb):
    """
    Enhanced skin tone detection from image using multiple color spaces
    
    Args:
        img_rgb: RGB image
        
    Returns:
        str: Detected skin tone (fair, medium, olive, dark, neutral)
    """
    # Convert to different color spaces for better skin detection
    img_hsv = cv2.cvtColor(img_rgb, cv2.COLOR_RGB2HSV)
    img_ycrcb = cv2.cvtColor(img_rgb, cv2.COLOR_RGB2YCrCb)
    
    # Define skin color ranges in different color spaces
    # RGB skin color range
    lower_rgb = np.array([95, 40, 20], dtype=np.uint8)
    upper_rgb = np.array([255, 200, 170], dtype=np.uint8)
    
    # HSV skin color range
    lower_hsv = np.array([0, 15, 30], dtype=np.uint8)
    upper_hsv = np.array([50, 150, 255], dtype=np.uint8)
    
    # YCrCb skin color range
    lower_ycrcb = np.array([0, 135, 85], dtype=np.uint8)
    upper_ycrcb = np.array([255, 180, 135], dtype=np.uint8)
    
    # Create masks for each color space
    mask_rgb = cv2.inRange(img_rgb, lower_rgb, upper_rgb)
    mask_hsv = cv2.inRange(img_hsv, lower_hsv, upper_hsv)
    mask_ycrcb = cv2.inRange(img_ycrcb, lower_ycrcb, upper_ycrcb)
    
    # Combine masks for better skin detection
    skin_mask = cv2.bitwise_or(mask_rgb, mask_hsv)
    skin_mask = cv2.bitwise_or(skin_mask, mask_ycrcb)
    
    # Apply morphological operations to clean up the mask
    kernel = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (5, 5))
    skin_mask = cv2.morphologyEx(skin_mask, cv2.MORPH_OPEN, kernel)
    skin_mask = cv2.morphologyEx(skin_mask, cv2.MORPH_CLOSE, kernel)
    
    # Apply mask to get only skin pixels
    skin_pixels = cv2.bitwise_and(img_rgb, img_rgb, mask=skin_mask)
    
    # Calculate average color of skin pixels
    total_pixels = np.sum(skin_mask > 0)
    if total_pixels > 0:
        r_avg = np.sum(skin_pixels[:,:,0]) / total_pixels
        g_avg = np.sum(skin_pixels[:,:,1]) / total_pixels
        b_avg = np.sum(skin_pixels[:,:,2]) / total_pixels
        
        # Calculate various color metrics
        rgb_avg = np.array([r_avg, g_avg, b_avg])
        brightness = (r_avg + g_avg + b_avg) / 3
        
        # Calculate ITA (Individual Typology Angle) for skin tone classification
        # ITA = [arctan((L* - 50)/b*)] × 180/π
        # Convert RGB to L*a*b* color space
        rgb_normalized = rgb_avg / 255.0
        # Approximate L* from RGB
        L = 0.2126 * r_avg + 0.7152 * g_avg + 0.0722 * b_avg
        # Approximate b* (blue-yellow) component
        b_star = (rgb_normalized[2] - rgb_normalized[1]) * 200
        
        # Calculate ITA angle
        if b_star != 0:
            ita = np.arctan((L - 50) / b_star) * 180 / np.pi
        else:
            ita = 0
            
        print(f"Skin analysis - RGB avg: {rgb_avg}, Brightness: {brightness:.1f}, ITA: {ita:.1f}")
        
        # Classify skin tone based on brightness and color metrics
        if brightness > 200 or ita > 55:
            return "fair"
        elif brightness > 170 or ita > 41:
            return "medium"
        elif brightness > 120 or ita > 28:
            return "olive"
        else:
            return "dark"
    
    print("No skin detected in the image, using neutral tone")
    return "neutral"  # Default if no skin detected

def get_dominant_emotion(face):
    """Extract dominant emotion from InsightFace result"""
    # This is a placeholder - InsightFace doesn't directly provide emotions
    # In a real implementation, you might use a separate emotion detection model
    return "neutral"

def get_recommendations(analysis, occasion='', scent_preference=''):
    """
    Generate fashion recommendations based on facial analysis
    
    Args:
        analysis: dict containing face_shape, skin_tone, gender, etc.
        occasion: Optional occasion preference
        scent_preference: Optional fragrance preference
        
    Returns:
        dict: Recommended outfits, accessories, fragrances, etc.
    """
    try:
        # Validate input
        if not analysis or not isinstance(analysis, dict):
            print("Invalid analysis data, using default values")
            app.logger.warning("Invalid analysis data, using default values")
            return get_default_recommendations(occasion)
        
        # Get cached data
        data = get_data()
        if not data:
            print("Failed to get data, using default recommendations")
            app.logger.warning("Failed to get data, using default recommendations")
            return get_default_recommendations(occasion)
            
        # Log the analysis data for debugging
        app.logger.info(f"Analysis data for recommendations: {analysis}")
        app.logger.info(f"Occasion: {occasion}, Scent preference: {scent_preference}")
        
        # Check if analysis failed
        if analysis.get('analysis_failed', False) or analysis.get('gender') == 'failed':
            print("Analysis failed, using default recommendations")
            app.logger.warning("Analysis failed, using default recommendations")
            return get_default_recommendations(occasion)
            
        # Extract and normalize analysis parameters with defaults
        gender = analysis.get('gender', 'neutral').lower()
        gender_confidence = analysis.get('gender_confidence', 0.0)
        face_shape = analysis.get('face_shape', 'oval').lower()
        skin_tone = analysis.get('skin_tone', 'medium').lower()
        age = analysis.get('age', 25)
        
        print(f"Generating recommendations for: Gender={gender} (conf: {gender_confidence:.2f}), " +
              f"Face shape={face_shape}, Skin tone={skin_tone}, Age={age}")
        
        # Normalize gender for data matching
        if gender in ['man', 'male']:
            gender = 'male'
        elif gender in ['woman', 'female']:
            gender = 'female'
        else:
            # If gender confidence is low, default to 'other'
            if gender_confidence < 0.70:
                print(f"Low gender confidence ({gender_confidence:.2f}), using 'other' as fallback")
                gender = 'other'
        
        # Get dataframes from cache
        outfits_df = data.get('outfits', pd.DataFrame())
        accessories_df = data.get('accessories', pd.DataFrame())
        skin_tone_df = data.get('skin_tone', pd.DataFrame())
        fragrance_df = data.get('fragrance', pd.DataFrame())
        
        # Check if dataframes are empty
        if outfits_df.empty and accessories_df.empty:
            print("Warning: All datasets are empty")
            return get_default_recommendations(occasion)
        
        # Print dataset info for debugging
        print(f"Dataset info - Outfits: {len(outfits_df)} rows, Accessories: {len(accessories_df)} rows")
        if not outfits_df.empty:
            print(f"Outfit columns: {outfits_df.columns.tolist()}")
        if not accessories_df.empty:
            print(f"Accessory columns: {accessories_df.columns.tolist()}")
        
        # 1. OUTFIT RECOMMENDATIONS
        # ------------------------
        outfit_recommendations = []
        try:
            if not outfits_df.empty:
                # Verify required columns exist
                required_columns = ['gender']
                if not all(col in outfits_df.columns for col in required_columns):
                    print(f"Outfits dataset missing required columns: {required_columns}")
                else:
                    # First try with gender, face shape and skin tone
                    outfit_filters = (
                        (outfits_df['gender'] == gender) | 
                        (outfits_df['gender'] == 'unisex')
                    )
                    
                    # Add face shape filter if available in dataset
                    if 'face_shape' in outfits_df.columns:
                        outfit_filters &= (outfits_df['face_shape'] == face_shape)
                    
                    # Add skin tone filter if available in dataset
                    if 'skin_tone' in outfits_df.columns:
                        outfit_filters &= (outfits_df['skin_tone'] == skin_tone)
                    
                    # Add occasion filter if provided and available
                    if occasion and 'occasion' in outfits_df.columns:
                        occasion_filter = (outfits_df['occasion'] == occasion)
                        # Try with occasion filter
                        filtered_outfits = outfits_df[outfit_filters & occasion_filter]
                        
                        # If no results, try without occasion filter
                        if len(filtered_outfits) == 0:
                            filtered_outfits = outfits_df[outfit_filters]
                    else:
                        filtered_outfits = outfits_df[outfit_filters]
                    
                    # If no matches, relax constraints one by one
                    if len(filtered_outfits) == 0:
                        print("No outfits found with all criteria, relaxing constraints")
                        # Try with just gender and face shape
                        if 'face_shape' in outfits_df.columns:
                            outfit_filters = (
                                (outfits_df['gender'] == gender) | 
                                (outfits_df['gender'] == 'unisex')
                            ) & (outfits_df['face_shape'] == face_shape)
                            filtered_outfits = outfits_df[outfit_filters]
                        
                        # If still no matches, try with just gender and skin tone
                        if len(filtered_outfits) == 0 and 'skin_tone' in outfits_df.columns:
                            outfit_filters = (
                                (outfits_df['gender'] == gender) | 
                                (outfits_df['gender'] == 'unisex')
                            ) & (outfits_df['skin_tone'] == skin_tone)
                            filtered_outfits = outfits_df[outfit_filters]
                        
                        # If still no matches, use just gender
                        if len(filtered_outfits) == 0:
                            outfit_filters = (
                                (outfits_df['gender'] == gender) | 
                                (outfits_df['gender'] == 'unisex')
                            )
                            filtered_outfits = outfits_df[outfit_filters]
                        
                        # Last resort: return any outfits
                        if len(filtered_outfits) == 0:
                            filtered_outfits = outfits_df
                    
                    # Get top outfit recommendations
                    if len(filtered_outfits) > 0:
                        # Sort by confidence boost if available, otherwise take first 3
                        if 'confidence_boost' in filtered_outfits.columns:
                            outfit_recommendations = filtered_outfits.sort_values(
                                by='confidence_boost', ascending=False
                            ).head(3).to_dict('records')
                        else:
                            outfit_recommendations = filtered_outfits.head(3).to_dict('records')
                        
                        print(f"Found {len(outfit_recommendations)} outfit recommendations")
                    else:
                        print("No matching outfits found in dataset")
            else:
                print("Outfits dataset is empty")
        except Exception as e:
            print(f"Error generating outfit recommendations: {e}")
            import traceback
            traceback.print_exc()
        
        # 2. ACCESSORY RECOMMENDATIONS
        # ---------------------------
        accessory_recommendations = []
        try:
            if not accessories_df.empty:
                # Verify required columns exist
                required_columns = ['gender']
                if not all(col in accessories_df.columns for col in required_columns):
                    print(f"Accessories dataset missing required columns: {required_columns}")
                else:
                    # Filter accessories by gender
                    accessory_filters = (
                        (accessories_df['gender'] == gender) | 
                        (accessories_df['gender'] == 'unisex')
                    )
                    
                    # Add face shape filter if available
                    if 'face_shape' in accessories_df.columns:
                        accessory_filters &= (accessories_df['face_shape'] == face_shape)
                    
                    # Add skin tone filter if available
                    if 'skin_tone' in accessories_df.columns:
                        accessory_filters &= (accessories_df['skin_tone'] == skin_tone)
                    
                    filtered_accessories = accessories_df[accessory_filters]
                    
                    # If no matches, use just gender filter
                    if len(filtered_accessories) == 0:
                        print("No accessories found with all criteria, using gender filter only")
                        filtered_accessories = accessories_df[
                            (accessories_df['gender'] == gender) | 
                            (accessories_df['gender'] == 'unisex')
                        ]
                    
                    # If still no matches, return any accessories
                    if len(filtered_accessories) == 0:
                        print("No accessories found with gender filter, returning any accessories")
                        filtered_accessories = accessories_df
                    
                    # Get accessory recommendations - ensure we get different types if possible
                    if len(filtered_accessories) > 0:
                        if 'accessory_type' in filtered_accessories.columns:
                            # Group by accessory type and get top item from each type
                            accessory_types = filtered_accessories['accessory_type'].unique()
                            
                            # Limit to 3 accessory types
                            for acc_type in accessory_types[:3]:
                                type_accessories = filtered_accessories[filtered_accessories['accessory_type'] == acc_type]
                                if len(type_accessories) > 0:
                                    # Get the first item of this type
                                    accessory_recommendations.append(type_accessories.iloc[0].to_dict())
                        else:
                            # If no accessory_type column, just take the first 3
                            accessory_recommendations = filtered_accessories.head(3).to_dict('records')
                        
                        print(f"Found {len(accessory_recommendations)} accessory recommendations")
                    else:
                        print("No matching accessories found in dataset")
            else:
                print("Accessories dataset is empty")
        except Exception as e:
            print(f"Error generating accessory recommendations: {e}")
            import traceback
            traceback.print_exc()
        
        # 3. COLOR PALETTE RECOMMENDATIONS
        # -------------------------------
        # Use color palette from analysis if available, otherwise generate it
        if 'color_palette' in analysis and analysis['color_palette']:
            color_palette = analysis['color_palette']
            print("Using color palette from analysis results")
        else:
            # Generate color palette based on skin tone
            color_palette = generate_color_palette(skin_tone)
            print("Generated new color palette based on skin tone")
            
        # Use palette description from analysis if available, otherwise use default
        if 'palette_description' in analysis and analysis['palette_description']:
            palette_description = analysis['palette_description']
            print(f"Using palette description from analysis: {palette_description}")
        else:
            palette_description = "Balanced undertone suitable for all palettes"
            
            # Try to get description from dataset if not in analysis
            try:
                if not skin_tone_df.empty:
                    # Verify required columns exist
                    required_columns = ['skin_tone']
                    if not all(col in skin_tone_df.columns for col in required_columns):
                        print(f"Skin tone dataset missing required columns: {required_columns}")
                    else:
                        palette_filter = (skin_tone_df['skin_tone'] == skin_tone)
                        
                        # Add gender filter if available
                        if 'gender' in skin_tone_df.columns:
                            palette_filter &= (
                                (skin_tone_df['gender'] == gender) | 
                                (skin_tone_df['gender'] == 'other')
                            )
                        
                        palette_info = skin_tone_df[palette_filter]
                        
                        # If no matches, use just skin tone
                        if len(palette_info) == 0:
                            palette_info = skin_tone_df[skin_tone_df['skin_tone'] == skin_tone]
                        
                        # If still no matches, use any skin tone info
                        if len(palette_info) == 0:
                            palette_info = skin_tone_df
                        
                        # Get palette description
                        if len(palette_info) > 0 and 'description' in palette_info.columns:
                            palette_description = palette_info.iloc[0]['description']
                            print(f"Found color palette description: {palette_description}")
                else:
                    print("Skin tone dataset is empty, using default palette description")
            except Exception as e:
                print(f"Error getting palette description: {e}")
                import traceback
                traceback.print_exc()
        
        # 4. FRAGRANCE RECOMMENDATIONS
        # ---------------------------
        print(f"Generating fragrance recommendations for gender={gender}, occasion={occasion}, scent_preference={scent_preference}")
        
        # Always add at least one default recommendation
        fragrances = [
            {
                'recommended_fragrance': 'Versatile Signature Scent',
                'occasion': 'everyday',
                'scent_profile': 'Balanced and versatile',
                'smell_preference': 'balanced'
            }
        ]
        
        try:
            fragrance_df = data['fragrance']
            
            # First try to find exact matches based on occasion, scent preference and gender
            if occasion and scent_preference:
                print(f"Looking for fragrances matching occasion={occasion}, scent={scent_preference}, gender={gender}")
                fragrance_rows = fragrance_df[
                    (fragrance_df['occasion'].str.lower() == occasion.lower()) &
                    (fragrance_df['smell_preference'].str.lower() == scent_preference.lower()) &
                    (fragrance_df['gender'].str.lower() == gender)
                ]
                if not fragrance_rows.empty:
                    print(f"Found {len(fragrance_rows)} matching fragrances")
                    fragrances = []  # Clear default and use matches
                    for _, row in fragrance_rows.iterrows():
                        fragrances.append({
                            'recommended_fragrance': row.get('recommended_fragrance', ''),
                            'occasion': row.get('occasion', ''),
                            'scent_profile': row.get('scent_profile', row.get('smell_preference', '')),
                            'smell_preference': row.get('smell_preference', '')
                        })
                else:
                    print("No exact matches found")
            
            # If no exact matches or no preferences specified, try to find matches based on gender only
            if len(fragrances) <= 1:  # Only default recommendation exists
                print(f"Looking for fragrances matching gender={gender}")
                gender_rows = fragrance_df[
                    (fragrance_df['gender'].str.lower() == gender)
                ]
                if not gender_rows.empty:
                    print(f"Found {len(gender_rows)} gender-matching fragrances")
                    if len(fragrances) == 1 and fragrances[0]['recommended_fragrance'] == 'Versatile Signature Scent':
                        fragrances = []  # Clear default if it's the only one
                    
                    # Take up to 3 random fragrances that match the gender
                    sample_size = min(3, len(gender_rows))
                    for _, row in gender_rows.sample(n=sample_size).iterrows():
                        fragrances.append({
                            'recommended_fragrance': row.get('recommended_fragrance', ''),
                            'occasion': row.get('occasion', ''),
                            'scent_profile': row.get('scent_profile', row.get('smell_preference', '')),
                            'smell_preference': row.get('smell_preference', '')
                        })
            
            # Make sure we have at least one recommendation
            if not fragrances:
                print("Adding default fragrance recommendation")
                fragrances.append({
                    'recommended_fragrance': 'Versatile Signature Scent',
                    'occasion': occasion or 'everyday',
                    'scent_profile': 'Balanced and versatile',
                    'smell_preference': scent_preference or 'balanced'
                })
                
            # Add a second default recommendation if we only have one
            if len(fragrances) == 1:
                fragrances.append({
                    'recommended_fragrance': 'Classic Signature Scent',
                    'occasion': 'formal',
                    'scent_profile': 'Sophisticated and elegant',
                    'smell_preference': 'woody'
                })
                
            print(f"Final fragrance recommendations: {fragrances}")
                
        except Exception as e:
            print(f"Error generating fragrance recommendations: {e}")
            import traceback
            traceback.print_exc()
            
            # Make sure we have at least one recommendation
            if not fragrances:
                fragrances.append({
                    'recommended_fragrance': 'Classic Signature Scent',
                    'occasion': 'everyday',
                    'scent_profile': 'Balanced and versatile',
                    'smell_preference': 'balanced'
                })
        recommendations = {
            'outfits': outfit_recommendations,
            'accessories': accessory_recommendations,
            'color_palette': color_palette,
            'palette_description': palette_description,
            'fragrances': fragrances,
            'analysis_summary': {
                'gender': gender,
                'face_shape': face_shape,
                'skin_tone': skin_tone,
                'age': age,
                'occasion': occasion if occasion else 'everyday'
            }
        }
        
        # Check if we have any recommendations at all
        if (not outfit_recommendations and not accessory_recommendations and 
            not fragrance_recommendations):
            print("Warning: No recommendations found in any category")
            # Add some default recommendations
            if gender == 'male':
                recommendations['outfits'] = [
                    {'outfit_link': '/static/images/default_male_outfit.jpg', 'description': 'Classic casual outfit for men'}
                ]
                recommendations['accessories'] = [
                    {'accessory_link': '/static/images/default_male_accessory.jpg', 'description': 'Versatile watch that complements any outfit'}
                ]
                recommendations['fragrances'] = [
                    {
                        'recommended_fragrance': 'Gentleman\'s Choice',
                        'occasion': 'formal',
                        'scent_profile': 'Woody and spicy',
                        'smell_preference': 'woody'
                    },
                    {
                        'recommended_fragrance': 'Fresh Impact',
                        'occasion': 'casual',
                        'scent_profile': 'Citrus and aquatic',
                        'smell_preference': 'citrus'
                    }
                ]
            elif gender == 'female':
                recommendations['outfits'] = [
                    {'outfit_link': '/static/images/default_female_outfit.jpg', 'description': 'Elegant casual outfit for women'}
                ]
                recommendations['accessories'] = [
                    {'accessory_link': '/static/images/default_female_accessory.jpg', 'description': 'Versatile jewelry that complements any outfit'}
                ]
                recommendations['fragrances'] = [
                    {
                        'recommended_fragrance': 'Floral Elegance',
                        'occasion': 'formal',
                        'scent_profile': 'Floral and sweet',
                        'smell_preference': 'floral'
                    },
                    {
                        'recommended_fragrance': 'Fresh Breeze',
                        'occasion': 'casual',
                        'scent_profile': 'Light and refreshing',
                        'smell_preference': 'fresh'
                    }
                ]
            else:
                recommendations['outfits'] = [
                    {'outfit_link': '/static/images/default_neutral_outfit.jpg', 'description': 'Versatile outfit suitable for any style'}
                ]
                recommendations['accessories'] = [
                    {'accessory_link': '/static/images/default_neutral_accessory.jpg', 'description': 'Minimalist accessories that complement any outfit'}
                ]
                recommendations['fragrances'] = [
                    {
                        'recommended_fragrance': 'Universal Appeal',
                        'occasion': 'everyday',
                        'scent_profile': 'Clean and balanced',
                        'smell_preference': 'fresh'
                    },
                    {
                        'recommended_fragrance': 'Citrus Burst',
                        'occasion': 'casual',
                        'scent_profile': 'Energizing and vibrant',
                        'smell_preference': 'citrus'
                    }
                ]
        
        return recommendations
    except Exception as e:
        print(f"Critical error in get_recommendations: {e}")
        import traceback
        traceback.print_exc()
        return get_default_recommendations(occasion)

def get_default_recommendations(occasion='everyday'):
    """Return default recommendations when recommendation generation fails"""
    print("Using default recommendations due to analysis failure")
    
    # Create more complete default data that matches the expected structure in the frontend
    # Add a flag to indicate these are fallback recommendations
    return {
        'is_fallback': True,
        'outfits': [
            {
                'outfit_link': 'https://example.com/outfit1',
                'description': 'Versatile outfit suitable for any style',
                'occasion': occasion or 'everyday',
                'confidence_boost': 0.85,
                'gender': 'unisex'
            },
            {
                'outfit_link': 'https://example.com/outfit2',
                'description': 'Classic style that works for most body types',
                'occasion': 'casual',
                'confidence_boost': 0.75,
                'gender': 'unisex'
            }
        ],
        'accessories': [
            {
                'accessory_link': 'https://example.com/accessory1',
                'accessory_type': 'Necklace',
                'recommendation': 'Minimalist pendant that complements any outfit',
                'gender': 'unisex'
            },
            {
                'accessory_link': 'https://example.com/accessory2',
                'accessory_type': 'Watch',
                'recommendation': 'Classic timepiece that adds sophistication',
                'gender': 'unisex'
            }
        ],
        'color_palette': ['#E6B8A2', '#D8A48F', '#CD8D7B', '#B67162', '#A75D5D'],
        'palette_description': "Versatile palette suitable for all skin tones and occasions",
        'fragrances': [
            {
                'recommended_fragrance': 'Fresh Citrus',
                'occasion': 'everyday',
                'scent_profile': 'Light and refreshing',
                'smell_preference': 'citrus'
            },
            {
                'recommended_fragrance': 'Warm Amber',
                'occasion': 'evening',
                'scent_profile': 'Rich and sophisticated',
                'smell_preference': 'woody'
            }
        ],
        'is_default': True
    }

def generate_color_palette(skin_tone):
    """
    Generate a comprehensive color palette based on skin tone
    
    Args:
        skin_tone: Detected skin tone (fair, medium, olive, dark, neutral)
        
    Returns:
        dict: Color palette with categorized colors (neutrals, statement, accent, etc.)
    """
    # Enhanced color palettes for different skin tones with color categories
    palettes = {
        'fair': {
            'neutrals': ['#F5F5F5', '#E0E0E0', '#D3D3D3', '#A9A9A9', '#696969'],
            'statement': ['#7EB5A6', '#A5678E', '#7A9CC6', '#C08552', '#AF4035'],
            'accent': ['#F5D6C6', '#EAB8B8', '#C9E4CA', '#DBCDF0', '#F2C6DE'],
            'jewel_tones': ['#26619C', '#9C2661', '#619C26', '#61269C', '#9C6126'],
            'seasonal': {
                'spring': ['#98FB98', '#FFB6C1', '#87CEFA', '#FFFACD', '#E6E6FA'],
                'summer': ['#ADD8E6', '#F08080', '#98FB98', '#FFDAB9', '#D8BFD8'],
                'fall': ['#D2B48C', '#8B4513', '#CD853F', '#DAA520', '#B8860B'],
                'winter': ['#483D8B', '#800000', '#008080', '#4B0082', '#2F4F4F']
            }
        },
        'medium': {
            'neutrals': ['#E8D0B8', '#D3BC9C', '#B0A18F', '#8C7A6B', '#5E514D'],
            'statement': ['#D3A75A', '#BF4342', '#488286', '#7D4E57', '#7A7A7A'],
            'accent': ['#F2D2BD', '#F5B895', '#F8AD9D', '#C4BBAF', '#DEBA9D'],
            'jewel_tones': ['#8A0917', '#145214', '#034694', '#8B008B', '#8B4500'],
            'seasonal': {
                'spring': ['#F0E68C', '#FF7F50', '#7FFFD4', '#FFA07A', '#B0E0E6'],
                'summer': ['#FF6347', '#20B2AA', '#FF8C00', '#9370DB', '#3CB371'],
                'fall': ['#CD5C5C', '#DAA520', '#556B2F', '#8B0000', '#A0522D'],
                'winter': ['#191970', '#800000', '#006400', '#4B0082', '#2F4F4F']
            }
        },
        'olive': {
            'neutrals': ['#D1A77F', '#C19A6B', '#A67D5D', '#8B5A2B', '#704214'],
            'statement': ['#567572', '#8B008B', '#006400', '#8B4513', '#4B0082'],
            'accent': ['#E6C2A0', '#D4AC6E', '#F0D2B4', '#DEB887', '#DAA06D'],
            'jewel_tones': ['#800020', '#228B22', '#00008B', '#8B008B', '#8B4500'],
            'seasonal': {
                'spring': ['#FFDAB9', '#FF7F50', '#00FA9A', '#FFD700', '#DDA0DD'],
                'summer': ['#FF6347', '#48D1CC', '#FF8C00', '#9932CC', '#2E8B57'],
                'fall': ['#B22222', '#B8860B', '#556B2F', '#800000', '#A0522D'],
                'winter': ['#000080', '#8B0000', '#006400', '#4B0082', '#2F4F4F']
            }
        },
        'dark': {
            'neutrals': ['#FFFFFF', '#F5F5F5', '#D3D3D3', '#A9A9A9', '#696969'],
            'statement': ['#FFD700', '#FF4500', '#00CED1', '#9932CC', '#FF8C00'],
            'accent': ['#FFF8DC', '#FFFACD', '#E0FFFF', '#FFE4E1', '#F0FFF0'],
            'jewel_tones': ['#FF0000', '#00FF00', '#0000FF', '#FFFF00', '#FF00FF'],
            'seasonal': {
                'spring': ['#FFFF00', '#FF4500', '#00FF7F', '#FFFF54', '#FF1493'],
                'summer': ['#FF6347', '#00FFFF', '#FFA500', '#EE82EE', '#00FF00'],
                'fall': ['#FF4500', '#FFD700', '#32CD32', '#DC143C', '#FF8C00'],
                'winter': ['#1E90FF', '#FF0000', '#00FF00', '#8A2BE2', '#00FFFF']
            }
        },
        'neutral': {
            'neutrals': ['#F5F5DC', '#D3D3D3', '#A9A9A9', '#696969', '#000000'],
            'statement': ['#A0522D', '#6B8E23', '#4682B4', '#800080', '#CD853F'],
            'accent': ['#F0E68C', '#E6E6FA', '#B0C4DE', '#FFE4C4', '#D8BFD8'],
            'jewel_tones': ['#8B0000', '#006400', '#00008B', '#8B008B', '#8B4500'],
            'seasonal': {
                'spring': ['#98FB98', '#FFC0CB', '#87CEEB', '#FFFACD', '#DDA0DD'],
                'summer': ['#F08080', '#66CDAA', '#FFA07A', '#9370DB', '#3CB371'],
                'fall': ['#CD5C5C', '#DAA520', '#556B2F', '#8B0000', '#A0522D'],
                'winter': ['#483D8B', '#800000', '#008080', '#4B0082', '#2F4F4F']
            }
        }
    }
    
    # Return the palette for the given skin tone, or the neutral palette if not found
    return palettes.get(skin_tone, palettes['neutral'])

if __name__ == '__main__':
    # Enable more detailed logging
    import logging
    logging.basicConfig(level=logging.DEBUG)
    app.logger.setLevel(logging.DEBUG)
    
    with app.app_context():
        db.create_all()
    
    app.run(debug=True, use_reloader=False)
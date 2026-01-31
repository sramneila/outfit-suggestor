from flask_wtf import FlaskForm
from wtforms import StringField, PasswordField, SubmitField, FileField, TextAreaField, SelectField, SelectMultipleField, BooleanField
from wtforms.validators import DataRequired, Email, EqualTo, Length, Optional
from flask_wtf.file import FileAllowed, FileRequired, FileField

class RegistrationForm(FlaskForm):
    username = StringField('Username', validators=[DataRequired(), Length(min=3, max=64)])
    email = StringField('Email', validators=[DataRequired(), Email()])
    password = PasswordField('Password', validators=[DataRequired(), Length(min=6)])
    confirm_password = PasswordField('Confirm Password', validators=[DataRequired(), EqualTo('password')])
    submit = SubmitField('Register')

class LoginForm(FlaskForm):
    username = StringField('Username', validators=[DataRequired()])
    password = PasswordField('Password', validators=[DataRequired()])
    remember_me = BooleanField('Remember Me')
    submit = SubmitField('Login')

class UploadImageForm(FlaskForm):
    image = FileField('Upload Image', validators=[FileRequired(), FileAllowed(['jpg', 'jpeg', 'png'], 'Images only!')])
    occasion = SelectField('Occasion', choices=[
        ('', 'Select Occasion'),
        ('casual', 'Casual'),
        ('formal', 'Formal'),
        ('party', 'Party'),
        ('beach', 'Beach'),
        ('sport', 'Sport/Active'),
        ('festival', 'Festival'),
        ('date', 'Date'),
        ('office', 'Office/Work')
    ], validators=[Optional()])
    scent_preference = SelectField('Scent Preference', choices=[
        ('', 'Select Scent'),
        ('citrus', 'Citrus'),
        ('floral', 'Floral'),
        ('woody', 'Woody'),
        ('oriental', 'Oriental'),
        ('fresh', 'Fresh'),
        ('sweet', 'Sweet')
    ], validators=[Optional()])
    submit = SubmitField('Analyze')

class ProfileForm(FlaskForm):
    full_name = StringField('Full Name', validators=[Optional(), Length(max=100)])
    profile_picture = FileField('Profile Picture', validators=[
        Optional(),
        FileAllowed(['jpg', 'jpeg', 'png'], 'Images only!')
    ])
    preferred_style = SelectMultipleField('Preferred Style', choices=[
        ('casual', 'Casual'),
        ('formal', 'Formal'),
        ('bohemian', 'Bohemian'),
        ('vintage', 'Vintage'),
        ('streetwear', 'Streetwear'),
        ('minimalist', 'Minimalist'),
        ('athleisure', 'Athleisure'),
        ('preppy', 'Preppy'),
        ('glamorous', 'Glamorous')
    ], validators=[Optional()])
    favorite_colors = StringField('Favorite Colors', validators=[Optional(), Length(max=200)])
    preferred_occasions = SelectMultipleField('Preferred Occasions', choices=[
        ('casual', 'Casual'),
        ('formal', 'Formal'),
        ('party', 'Party'),
        ('beach', 'Beach'),
        ('sport', 'Sport/Active'),
        ('festival', 'Festival'),
        ('date', 'Date'),
        ('office', 'Office/Work')
    ], validators=[Optional()])
    submit = SubmitField('Update Profile')
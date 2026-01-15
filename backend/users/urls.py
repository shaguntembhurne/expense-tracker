from django.contrib import admin
from django.urls import path
from .views import FirebaseGoogleAuth
from rest_framework_simplejwt.views import TokenObtainPairView, TokenRefreshView
urlpatterns = [
    # Google Auth
    path("api/auth/firebase/login/", FirebaseGoogleAuth.as_view()),
    path("api/token/", TokenObtainPairView.as_view()),
    path("api/token/refresh/", TokenRefreshView.as_view()),
]

from rest_framework.views import APIView
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework import status

from firebase_admin import auth as firebase_auth
from django.contrib.auth.models import User
from rest_framework_simplejwt.tokens import RefreshToken

from backend.firebase import init_firebase
import logging

logger = logging.getLogger(__name__)

# 🔹 Init Firebase ONCE
init_firebase()


class FirebaseGoogleAuth(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        id_token = request.data.get("id_token")

        if not id_token:
            return Response(
                {"error": "Missing Firebase ID token"},
                status=status.HTTP_400_BAD_REQUEST,
            )

        try:
            # 🔹 Verify Firebase token
            decoded_token = firebase_auth.verify_id_token(id_token)

            uid = decoded_token.get("uid")
            email = decoded_token.get("email")
            name = decoded_token.get("name", "")

            # ✅ DEV MODE: allow unverified emails
            if not email:
                return Response(
                    {"error": "Email not found in token"},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            # 🔹 Create or get Django user
            user, created = User.objects.get_or_create(
                email=email,
                defaults={
                    "username": uid,  # stable & safe
                    "first_name": name.split(" ")[0] if name else "",
                },
            )

            # 🔹 Issue JWT
            refresh = RefreshToken.for_user(user)

            return Response(
                {
                    "access": str(refresh.access_token),
                    "refresh": str(refresh),
                    "user": {
                        "email": email,
                        "name": name,
                        "uid": uid,
                    },
                },
                status=status.HTTP_200_OK,
            )

        except firebase_auth.InvalidIdTokenError:
            return Response(
                {"error": "Invalid Firebase token"},
                status=status.HTTP_401_UNAUTHORIZED,
            )

        except firebase_auth.ExpiredIdTokenError:
            return Response(
                {"error": "Firebase token expired"},
                status=status.HTTP_401_UNAUTHORIZED,
            )

        except Exception as e:
            logger.exception("Firebase auth failed")
            return Response(
                {"error": "Authentication failed"},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR,
            )

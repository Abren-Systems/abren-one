from django.contrib.auth import authenticate, login, logout, update_session_auth_hash
from django.middleware.csrf import get_token
from drf_spectacular.utils import extend_schema, inline_serializer
from rest_framework import serializers, status
from rest_framework.exceptions import AuthenticationFailed
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.request import Request
from rest_framework.response import Response
from rest_framework.views import APIView

from abren_one.platform.identity.interfaces.api.v1.serializers import (
    ChangePasswordRequestSerializer,
    LoginRequestSerializer,
    UpdateProfileRequestSerializer,
    UserResponseSerializer,
)
from abren_one.platform.identity.models import User


class LoginView(APIView):
    """Authenticate with username/password and establish a Django session."""

    permission_classes = [AllowAny]
    throttle_scope = "auth"

    @extend_schema(
        request=LoginRequestSerializer,
        responses={200: UserResponseSerializer},
        description="Login with credentials and receive a session cookie.",
    )
    def post(self, request: Request) -> Response:
        serializer = LoginRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        user = authenticate(
            request,
            username=serializer.validated_data["username"],
            password=serializer.validated_data["password"],
        )
        if user is None:
            raise AuthenticationFailed("Invalid username or password.")

        if not user.is_active:
            raise AuthenticationFailed("User account is inactive.")

        login(request, user)
        # Ensure CSRF cookie is set on login response
        get_token(request)
        return Response(UserResponseSerializer(user).data, status=status.HTTP_200_OK)


class LogoutView(APIView):
    """Terminate the current Django session."""

    permission_classes = [IsAuthenticated]

    @extend_schema(
        request=None,
        responses={200: inline_serializer("LogoutResponse", fields={"detail": serializers.CharField()})},
        description="Log out the current session.",
    )
    def post(self, request: Request) -> Response:
        logout(request)
        return Response({"detail": "Successfully logged out."}, status=status.HTTP_200_OK)


class CurrentUserView(APIView):
    """Retrieve or update profile details for the currently authenticated user."""

    permission_classes = [IsAuthenticated]

    @extend_schema(
        responses={200: UserResponseSerializer},
        description="Get current authenticated user profile.",
    )
    def get(self, request: Request) -> Response:
        return Response(UserResponseSerializer(request.user).data, status=status.HTTP_200_OK)

    @extend_schema(
        request=UpdateProfileRequestSerializer,
        responses={200: UserResponseSerializer},
        description="Update profile fields for the currently authenticated user.",
    )
    def patch(self, request: Request) -> Response:
        user = request.user
        if not isinstance(user, User):
            raise AuthenticationFailed("Authenticated user is invalid.")

        serializer = UpdateProfileRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        update_fields: list[str] = []
        for field in ("email", "first_name", "last_name"):
            if field in serializer.validated_data:
                setattr(user, field, serializer.validated_data[field].strip())
                update_fields.append(field)

        if update_fields:
            user.save(update_fields=update_fields)

        return Response(UserResponseSerializer(user).data, status=status.HTTP_200_OK)


class ChangePasswordView(APIView):
    """Update the authenticated user's password while preserving the active session."""

    permission_classes = [IsAuthenticated]
    throttle_scope = "auth"

    @extend_schema(
        request=ChangePasswordRequestSerializer,
        responses={200: inline_serializer("ChangePasswordResponse", fields={"detail": serializers.CharField()})},
        description="Change password for the currently authenticated user.",
    )
    def post(self, request: Request) -> Response:
        user = request.user
        if not isinstance(user, User):
            raise AuthenticationFailed("Authenticated user is invalid.")

        serializer = ChangePasswordRequestSerializer(data=request.data, context={"user": user})
        serializer.is_valid(raise_exception=True)

        user.set_password(serializer.validated_data["new_password"])
        user.save(update_fields=["password"])
        # Preserve the active session hash so the user isn't logged out on the next request.
        update_session_auth_hash(request, user)

        return Response({"detail": "Password updated successfully."}, status=status.HTTP_200_OK)


class CsrfTokenView(APIView):
    """Return a CSRF token and set the csrftoken cookie."""

    permission_classes = [AllowAny]

    @extend_schema(
        responses={200: inline_serializer("CsrfTokenResponse", fields={"csrfToken": serializers.CharField()})},
        description="Retrieve CSRF token for subsequent mutating requests.",
    )
    def get(self, request: Request) -> Response:
        token = get_token(request)
        return Response({"csrfToken": token}, status=status.HTTP_200_OK)

import uuid

import pytest
from django.core.cache import cache
from rest_framework import status
from rest_framework.test import APIClient

from abren_one.platform.identity.models import User


@pytest.mark.django_db
class TestIdentityAuthApi:
    def setup_method(self) -> None:
        self.client = APIClient()
        self.password = "StrongPass123!"
        self.user = User.objects.create_user(
            username=f"user_{uuid.uuid4().hex[:8]}",
            email="testuser@example.org",
            password=self.password,
            first_name="Jane",
            last_name="Doe",
        )

    def test_csrf_token_endpoint(self) -> None:
        response = self.client.get("/api/v1/auth/csrf/")
        assert response.status_code == status.HTTP_200_OK
        assert isinstance(response.data, dict)
        assert "csrfToken" in response.data
        assert len(response.data["csrfToken"]) > 0

    def test_login_success(self) -> None:
        response = self.client.post(
            "/api/v1/auth/login/",
            {"username": self.user.username, "password": self.password},
            format="json",
        )
        assert response.status_code == status.HTTP_200_OK
        assert isinstance(response.data, dict)
        assert response.data["username"] == self.user.username
        assert response.data["email"] == "testuser@example.org"
        assert response.data["first_name"] == "Jane"
        assert response.data["last_name"] == "Doe"

        # Verify session was created
        me_response = self.client.get("/api/v1/auth/me/")
        assert me_response.status_code == status.HTTP_200_OK
        assert isinstance(me_response.data, dict)
        assert me_response.data["id"] == str(self.user.id)

    def test_login_invalid_credentials_fails(self) -> None:
        response = self.client.post(
            "/api/v1/auth/login/",
            {"username": self.user.username, "password": "wrongpassword"},
            format="json",
        )
        assert response.status_code == status.HTTP_403_FORBIDDEN or response.status_code == status.HTTP_401_UNAUTHORIZED

    def test_login_inactive_user_fails(self) -> None:
        self.user.is_active = False
        self.user.save()

        response = self.client.post(
            "/api/v1/auth/login/",
            {"username": self.user.username, "password": self.password},
            format="json",
        )
        assert response.status_code in (status.HTTP_401_UNAUTHORIZED, status.HTTP_403_FORBIDDEN)

    def test_logout_success(self) -> None:
        self.client.force_authenticate(user=self.user)
        response = self.client.post("/api/v1/auth/logout/")
        assert response.status_code == status.HTTP_200_OK
        assert isinstance(response.data, dict)
        assert response.data["detail"] == "Successfully logged out."

    def test_logout_unauthenticated_fails(self) -> None:
        response = self.client.post("/api/v1/auth/logout/")
        assert response.status_code == status.HTTP_401_UNAUTHORIZED or response.status_code == status.HTTP_403_FORBIDDEN

    def test_me_unauthenticated_fails(self) -> None:
        response = self.client.get("/api/v1/auth/me/")
        assert response.status_code in (status.HTTP_401_UNAUTHORIZED, status.HTTP_403_FORBIDDEN)

    def test_login_is_rate_limited(self) -> None:
        from unittest.mock import patch

        from rest_framework.throttling import ScopedRateThrottle

        from abren_one.platform.identity.interfaces.api.v1.views import LoginView

        cache.clear()
        with (
            patch.object(LoginView, "throttle_classes", [ScopedRateThrottle]),
            patch.object(ScopedRateThrottle, "THROTTLE_RATES", {"auth": "2/minute"}),
        ):
            for _ in range(2):
                resp = self.client.post(
                    "/api/v1/auth/login/",
                    {"username": self.user.username, "password": "wrongpassword"},
                    format="json",
                )
                assert resp.status_code in (status.HTTP_401_UNAUTHORIZED, status.HTTP_403_FORBIDDEN)

            throttled_resp = self.client.post(
                "/api/v1/auth/login/",
                {"username": self.user.username, "password": "wrongpassword"},
                format="json",
            )
            assert throttled_resp.status_code == status.HTTP_429_TOO_MANY_REQUESTS
            assert isinstance(throttled_resp.data, dict)
            assert throttled_resp.data["code"] == "throttled"

    def test_update_profile_success(self) -> None:
        self.client.force_authenticate(user=self.user)
        response = self.client.patch(
            "/api/v1/auth/me/",
            {
                "first_name": "Yuma",
                "last_name": "Hassan",
                "email": "yuma.hassan@example.org",
                "username": "attempted_override",
            },
            format="json",
        )
        assert response.status_code == status.HTTP_200_OK
        assert isinstance(response.data, dict)
        assert response.data["first_name"] == "Yuma"
        assert response.data["last_name"] == "Hassan"
        assert response.data["email"] == "yuma.hassan@example.org"
        assert response.data["username"] == self.user.username

        self.user.refresh_from_db()
        assert self.user.first_name == "Yuma"
        assert self.user.last_name == "Hassan"
        assert self.user.email == "yuma.hassan@example.org"

    def test_update_profile_invalid_email_and_unauthenticated(self) -> None:
        unauth_resp = self.client.patch("/api/v1/auth/me/", {"first_name": "No"}, format="json")
        assert unauth_resp.status_code in (status.HTTP_401_UNAUTHORIZED, status.HTTP_403_FORBIDDEN)

        self.client.force_authenticate(user=self.user)
        bad_email_resp = self.client.patch("/api/v1/auth/me/", {"email": "not-an-email"}, format="json")
        assert bad_email_resp.status_code == status.HTTP_400_BAD_REQUEST

    def test_change_password_success_keeps_session_active(self) -> None:
        # Use real session login rather than force_authenticate to verify session hash preservation.
        login_resp = self.client.post(
            "/api/v1/auth/login/",
            {"username": self.user.username, "password": self.password},
            format="json",
        )
        assert login_resp.status_code == status.HTTP_200_OK

        new_pw = "UpdatedStrongPass987!"
        change_resp = self.client.post(
            "/api/v1/auth/password/change/",
            {
                "current_password": self.password,
                "new_password": new_pw,
                "confirm_password": new_pw,
            },
            format="json",
        )
        assert change_resp.status_code == status.HTTP_200_OK
        assert isinstance(change_resp.data, dict)
        assert change_resp.data["detail"] == "Password updated successfully."

        # Session must remain authenticated after password change
        me_resp = self.client.get("/api/v1/auth/me/")
        assert me_resp.status_code == status.HTTP_200_OK

        # Old password fails, new password succeeds on fresh client
        fresh_client = APIClient()
        old_login = fresh_client.post(
            "/api/v1/auth/login/",
            {"username": self.user.username, "password": self.password},
            format="json",
        )
        assert old_login.status_code in (status.HTTP_401_UNAUTHORIZED, status.HTTP_403_FORBIDDEN)

        new_login = fresh_client.post(
            "/api/v1/auth/login/",
            {"username": self.user.username, "password": new_pw},
            format="json",
        )
        assert new_login.status_code == status.HTTP_200_OK

    def test_change_password_validation_failures(self) -> None:
        unauth_resp = self.client.post(
            "/api/v1/auth/password/change/",
            {
                "current_password": self.password,
                "new_password": "UpdatedStrongPass987!",
                "confirm_password": "UpdatedStrongPass987!",
            },
            format="json",
        )
        assert unauth_resp.status_code in (status.HTTP_401_UNAUTHORIZED, status.HTTP_403_FORBIDDEN)

        self.client.force_authenticate(user=self.user)

        wrong_curr = self.client.post(
            "/api/v1/auth/password/change/",
            {
                "current_password": "WrongPassword123!",
                "new_password": "UpdatedStrongPass987!",
                "confirm_password": "UpdatedStrongPass987!",
            },
            format="json",
        )
        assert wrong_curr.status_code == status.HTTP_400_BAD_REQUEST

        mismatch = self.client.post(
            "/api/v1/auth/password/change/",
            {
                "current_password": self.password,
                "new_password": "UpdatedStrongPass987!",
                "confirm_password": "DifferentPassword987!",
            },
            format="json",
        )
        assert mismatch.status_code == status.HTTP_400_BAD_REQUEST

        common_pw = self.client.post(
            "/api/v1/auth/password/change/",
            {
                "current_password": self.password,
                "new_password": "password",
                "confirm_password": "password",
            },
            format="json",
        )
        assert common_pw.status_code == status.HTTP_400_BAD_REQUEST

    def test_patch_me_no_fields_and_non_user_principal_guards(self) -> None:
        from typing import Any

        from rest_framework.test import APIRequestFactory, force_authenticate

        from abren_one.platform.identity.interfaces.api.v1.views import ChangePasswordView, CurrentUserView

        # Empty PATCH succeeds without saving any fields
        self.client.force_authenticate(user=self.user)
        noop_resp = self.client.patch("/api/v1/auth/me/", {}, format="json")
        assert noop_resp.status_code == status.HTTP_200_OK

        # Non-User authenticated principal rejected cleanly in both views
        factory = APIRequestFactory()
        fake_user: Any = type("FakePrincipal", (), {"is_authenticated": True, "is_active": True})()

        patch_req = factory.patch("/api/v1/auth/me/", {"first_name": "X"}, format="json")
        force_authenticate(patch_req, user=fake_user)
        resp_me = CurrentUserView.as_view()(patch_req)
        assert resp_me.status_code == status.HTTP_403_FORBIDDEN

        pw_req = factory.post(
            "/api/v1/auth/password/change/",
            {"current_password": "a", "new_password": "b", "confirm_password": "b"},
            format="json",
        )
        force_authenticate(pw_req, user=fake_user)
        resp_pw = ChangePasswordView.as_view()(pw_req)
        assert resp_pw.status_code == status.HTTP_403_FORBIDDEN

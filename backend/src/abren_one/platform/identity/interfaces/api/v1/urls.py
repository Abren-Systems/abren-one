from django.urls import path

from abren_one.platform.identity.interfaces.api.v1.views import (
    ChangePasswordView,
    CsrfTokenView,
    CurrentUserView,
    LoginView,
    LogoutView,
)

app_name = "identity_api_v1"

urlpatterns = [
    path("login/", LoginView.as_view(), name="auth-login"),
    path("logout/", LogoutView.as_view(), name="auth-logout"),
    path("me/", CurrentUserView.as_view(), name="auth-me"),
    path("password/change/", ChangePasswordView.as_view(), name="auth-password-change"),
    path("csrf/", CsrfTokenView.as_view(), name="auth-csrf"),
]

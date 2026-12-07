from django.urls import path

from abren_one.platform.audit.interfaces.api.v1.views import AuditEventListView

app_name = "audit_api_v1"

urlpatterns = [
    path("events/", AuditEventListView.as_view(), name="audit-event-list"),
]

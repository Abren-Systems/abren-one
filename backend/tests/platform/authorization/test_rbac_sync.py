import ast
import re
from pathlib import Path

import pytest
from rest_framework import status
from rest_framework.test import APIClient

from abren_one.modules.organizations.models import Membership, Organization
from abren_one.platform.authorization.evaluator import get_permissions_for_role, has_permission
from abren_one.platform.authorization.roles import ROLE_PERMISSIONS, Role
from abren_one.platform.identity.models import User

REPO_ROOT = Path(__file__).resolve().parents[4]
BACKEND_SRC = REPO_ROOT / "backend" / "src" / "abren_one"
FRONTEND_SRC = REPO_ROOT / "frontend" / "src"
USE_PERMISSIONS_PATH = FRONTEND_SRC / "composables" / "usePermissions.ts"

_ROLE_HIERARCHY = {
    "owner": {"owner"},
    "admin": {"owner", "admin"},
    "staff": {"owner", "admin", "staff"},
    "member": {"owner", "admin", "staff", "member"},
}


def _extract_ts_object_map(source: str, const_name: str) -> dict[str, str]:
    match = re.search(rf"export const {const_name}[^=]*=\s*\{{(.*?)\n\}}(?:\s+as const)?;", source, re.DOTALL)
    assert match is not None, f"Could not find {const_name} in {USE_PERMISSIONS_PATH}"
    return dict(re.findall(r'"([^"]+)"\s*:\s*"([^"]+)"', match.group(1)))


def test_all_backend_permission_checks_exist_in_role_permissions() -> None:
    referenced: set[str] = set()
    for py_file in BACKEND_SRC.rglob("*.py"):
        if "tests" in py_file.parts:
            continue
        tree = ast.parse(py_file.read_text(encoding="utf-8"), filename=str(py_file))
        for node in ast.walk(tree):
            if not isinstance(node, ast.Call):
                continue
            func_name = None
            if isinstance(node.func, ast.Name):
                func_name = node.func.id
            elif isinstance(node.func, ast.Attribute):
                func_name = node.func.attr
            if func_name == "require_permission" and node.args:
                arg = node.args[0]
                if isinstance(arg, ast.Constant) and isinstance(arg.value, str):
                    referenced.add(arg.value)
            elif func_name == "check_permission" and len(node.args) >= 2:
                arg = node.args[1]
                if isinstance(arg, ast.Constant) and isinstance(arg.value, str):
                    referenced.add(arg.value)

    missing = referenced - set(ROLE_PERMISSIONS.keys())
    assert not missing, f"Backend permission checks missing from ROLE_PERMISSIONS: {sorted(missing)}"


def test_frontend_permissions_match_backend_roles() -> None:
    source = USE_PERMISSIONS_PATH.read_text(encoding="utf-8")
    action_to_backend = _extract_ts_object_map(source, "ACTION_BACKEND_PERMISSION")
    action_min_role = _extract_ts_object_map(source, "ACTION_MIN_ROLE")

    assert set(action_to_backend.keys()) == set(action_min_role.keys())

    all_roles = [r.value for r in Role]
    for action, backend_perm in action_to_backend.items():
        assert backend_perm in ROLE_PERMISSIONS, (
            f"Frontend action '{action}' maps to unknown backend permission '{backend_perm}'"
        )
        frontend_allowed = _ROLE_HIERARCHY[action_min_role[action]]
        backend_allowed = {role for role in all_roles if has_permission(role, backend_perm)}
        assert frontend_allowed == backend_allowed, (
            f"RBAC drift for '{action}' -> '{backend_perm}': "
            f"frontend={sorted(frontend_allowed)}, backend={sorted(backend_allowed)}"
        )

    for src_file in list(FRONTEND_SRC.rglob("*.vue")) + list(FRONTEND_SRC.rglob("*.ts")):
        if src_file.name.endswith(".spec.ts"):
            continue
        text = src_file.read_text(encoding="utf-8")
        for used_action in re.findall(r"""\bcan(?:Ref)?\(\s*['"]([^'"]+)['"]\s*\)""", text):
            assert used_action in action_to_backend, f"{src_file} references unmapped permission action '{used_action}'"


@pytest.mark.django_db
def test_organizations_list_returns_canonical_permissions() -> None:
    client = APIClient()
    user = User.objects.create_user(username="rbac_user", password="secretpassword")
    org_admin = Organization.objects.create(name="Admin Org", slug="admin-org")
    org_staff = Organization.objects.create(name="Staff Org", slug="staff-org")
    Membership.objects.create(organization=org_admin, user=user, role="admin", status="active")
    Membership.objects.create(organization=org_staff, user=user, role="staff", status="active")

    client.force_authenticate(user=user)
    res = client.get("/api/v1/organizations/")
    assert res.status_code == status.HTTP_200_OK
    assert isinstance(res.data, dict)

    by_slug = {item["slug"]: item for item in res.data["results"]}
    assert by_slug["admin-org"]["permissions"] == get_permissions_for_role("admin")
    assert by_slug["staff-org"]["permissions"] == get_permissions_for_role("staff")
    assert "audit:view" in by_slug["admin-org"]["permissions"]
    assert "audit:view" not in by_slug["staff-org"]["permissions"]

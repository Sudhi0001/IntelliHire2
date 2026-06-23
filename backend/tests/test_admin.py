"""IntelliHire admin endpoint tests (iteration 2): RBAC, overview, users, suspend, activity."""
import os
import uuid
import pytest
import requests

BASE_URL = os.environ.get("REACT_APP_BACKEND_URL", "https://aptitude-ai-5.preview.emergentagent.com").rstrip("/")
API = f"{BASE_URL}/api"

ADMIN_EMAIL = "admin@intellihire.com"
ADMIN_PASS = "Admin@123"
STUDENT_EMAIL = "student@intellihire.com"
STUDENT_PASS = "Student@123"


@pytest.fixture(scope="module")
def admin_session():
    s = requests.Session()
    r = s.post(f"{API}/auth/login", json={"email": ADMIN_EMAIL, "password": ADMIN_PASS}, timeout=30)
    assert r.status_code == 200, f"Admin login failed: {r.text}"
    assert r.json()["user"]["role"] == "admin"
    return s


@pytest.fixture(scope="module")
def student_session():
    s = requests.Session()
    r = s.post(f"{API}/auth/login", json={"email": STUDENT_EMAIL, "password": STUDENT_PASS}, timeout=30)
    assert r.status_code == 200, r.text
    return s


# ---------- RBAC ----------
class TestAdminRBAC:
    def test_student_forbidden_overview(self, student_session):
        r = student_session.get(f"{API}/admin/overview", timeout=15)
        assert r.status_code == 403

    def test_student_forbidden_users(self, student_session):
        r = student_session.get(f"{API}/admin/users", timeout=15)
        assert r.status_code == 403

    def test_student_forbidden_activity(self, student_session):
        r = student_session.get(f"{API}/admin/activity", timeout=15)
        assert r.status_code == 403

    def test_unauthenticated_admin(self):
        r = requests.get(f"{API}/admin/overview", timeout=15)
        assert r.status_code in (401, 403)


# ---------- OVERVIEW ----------
class TestAdminOverview:
    def test_overview_shape(self, admin_session):
        r = admin_session.get(f"{API}/admin/overview", timeout=30)
        assert r.status_code == 200, r.text
        d = r.json()
        for k in ["totals", "averages", "category_stats", "signup_series"]:
            assert k in d, f"missing key: {k}"
        assert isinstance(d["signup_series"], list)


# ---------- USERS ----------
class TestAdminUsers:
    def test_list_users(self, admin_session):
        r = admin_session.get(f"{API}/admin/users", timeout=20)
        assert r.status_code == 200, r.text
        users = r.json()
        users_list = users if isinstance(users, list) else users.get("users", [])
        assert any(u.get("email") == STUDENT_EMAIL for u in users_list)
        # Ensure no _id leaked
        for u in users_list:
            assert "_id" not in u

    def test_search_users(self, admin_session):
        r = admin_session.get(f"{API}/admin/users?q=student", timeout=20)
        assert r.status_code == 200
        users = r.json()
        users_list = users if isinstance(users, list) else users.get("users", [])
        assert any("student" in u.get("email", "").lower() for u in users_list)

    def test_cannot_delete_admin(self, admin_session):
        # Find admin user id
        r = admin_session.get(f"{API}/admin/users?q=admin@intellihire", timeout=15)
        users = r.json()
        users_list = users if isinstance(users, list) else users.get("users", [])
        admin_user = next((u for u in users_list if u.get("email") == ADMIN_EMAIL), None)
        assert admin_user, "Admin user not in list"
        admin_id = admin_user.get("id") or admin_user.get("user_id")
        dr = admin_session.delete(f"{API}/admin/users/{admin_id}", timeout=15)
        assert dr.status_code == 400, f"Should not allow deleting admin: {dr.status_code} {dr.text}"


# ---------- SUSPEND ----------
class TestAdminSuspend:
    def test_suspend_and_unsuspend_flow(self, admin_session):
        # Create a temp user to suspend
        s = requests.Session()
        email = f"suspend_{uuid.uuid4().hex[:8]}@example.com"
        rr = s.post(f"{API}/auth/register", json={"name": "Temp", "email": email, "password": "Passw0rd!"}, timeout=20)
        assert rr.status_code in (200, 201), rr.text

        # Find user id via admin
        lu = admin_session.get(f"{API}/admin/users?q={email}", timeout=15)
        users = lu.json()
        users_list = users if isinstance(users, list) else users.get("users", [])
        target = next((u for u in users_list if u.get("email") == email), None)
        assert target, "Temp user not found"
        uid = target.get("id") or target.get("user_id")

        # Suspend
        sr = admin_session.patch(f"{API}/admin/users/{uid}/suspend", json={"suspended": True}, timeout=15)
        assert sr.status_code == 200, sr.text

        # Try to login as suspended -> 403 with Account suspended
        ls = requests.post(f"{API}/auth/login", json={"email": email, "password": "Passw0rd!"}, timeout=15)
        assert ls.status_code == 403, f"Expected 403 for suspended login, got {ls.status_code} {ls.text}"
        assert "suspend" in ls.text.lower()

        # Unsuspend
        ur = admin_session.patch(f"{API}/admin/users/{uid}/suspend", json={"suspended": False}, timeout=15)
        assert ur.status_code == 200

        # Now login works
        ls2 = requests.post(f"{API}/auth/login", json={"email": email, "password": "Passw0rd!"}, timeout=15)
        assert ls2.status_code == 200, ls2.text

        # Cleanup: delete the temp user
        dr = admin_session.delete(f"{API}/admin/users/{uid}", timeout=15)
        assert dr.status_code in (200, 204)


# ---------- ACTIVITY ----------
class TestAdminActivity:
    def test_activity_returns_list(self, admin_session):
        r = admin_session.get(f"{API}/admin/activity", timeout=20)
        assert r.status_code == 200, r.text
        d = r.json()
        items = d if isinstance(d, list) else d.get("activity", d.get("items", []))
        assert isinstance(items, list)

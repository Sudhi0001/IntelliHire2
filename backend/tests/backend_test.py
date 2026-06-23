"""IntelliHire backend API tests covering auth, dashboard, aptitude, interview, resume, companies, leaderboard, mentor."""
import os
import io
import time
import uuid
import pytest
import requests

BASE_URL = os.environ.get("REACT_APP_BACKEND_URL", "https://aptitude-ai-5.preview.emergentagent.com").rstrip("/")
API = f"{BASE_URL}/api"

STUDENT_EMAIL = "student@intellihire.com"
STUDENT_PASS = "Student@123"
LONG = 90  # seconds for AI calls


@pytest.fixture(scope="session")
def student_session():
    s = requests.Session()
    r = s.post(f"{API}/auth/login", json={"email": STUDENT_EMAIL, "password": STUDENT_PASS}, timeout=30)
    assert r.status_code == 200, f"Seed login failed: {r.status_code} {r.text}"
    return s


# ---------- AUTH ----------
class TestAuth:
    def test_register_and_login_new_user(self):
        s = requests.Session()
        email = f"test_{uuid.uuid4().hex[:8]}@example.com"
        r = s.post(f"{API}/auth/register", json={"name": "Test User", "email": email, "password": "Passw0rd!"}, timeout=30)
        assert r.status_code in (200, 201), r.text
        data = r.json()
        assert "user" in data and data["user"]["email"] == email
        # cookies should be set
        assert any(c.name == "access_token" for c in s.cookies), "access_token cookie not set"

        # /me works using same session
        me = s.get(f"{API}/auth/me", timeout=15)
        assert me.status_code == 200
        assert me.json()["email"] == email

        # logout
        lo = s.post(f"{API}/auth/logout", timeout=15)
        assert lo.status_code == 200

        # re-login
        rl = s.post(f"{API}/auth/login", json={"email": email, "password": "Passw0rd!"}, timeout=15)
        assert rl.status_code == 200
        assert rl.json()["user"]["email"] == email

    def test_login_invalid_credentials(self):
        r = requests.post(f"{API}/auth/login", json={"email": STUDENT_EMAIL, "password": "wrongpw"}, timeout=15)
        assert r.status_code in (400, 401)

    def test_seeded_student_login(self, student_session):
        me = student_session.get(f"{API}/auth/me", timeout=15)
        assert me.status_code == 200
        assert me.json()["email"] == STUDENT_EMAIL

    def test_me_requires_auth(self):
        r = requests.get(f"{API}/auth/me", timeout=15)
        assert r.status_code in (401, 403)


# ---------- DASHBOARD ----------
class TestDashboard:
    def test_stats_shape(self, student_session):
        r = student_session.get(f"{API}/dashboard/stats", timeout=30)
        assert r.status_code == 200, r.text
        d = r.json()
        for k in ["highest_score", "average_score", "total_tests", "best_accuracy", "progress_series", "insights"]:
            assert k in d, f"missing key: {k}"
        assert isinstance(d["progress_series"], list)
        assert isinstance(d["insights"], list)


# ---------- APTITUDE ----------
class TestAptitude:
    def test_categories(self):
        r = requests.get(f"{API}/aptitude/categories", timeout=15)
        assert r.status_code == 200
        cats = r.json()
        assert isinstance(cats, list) and len(cats) == 4

    def test_generate_submit_attempts(self, student_session):
        # Generate
        r = student_session.post(
            f"{API}/aptitude/generate",
            json={"category": "Quantitative", "difficulty": "Easy", "count": 3},
            timeout=LONG,
        )
        assert r.status_code == 200, r.text
        gen = r.json()
        assert "questions" in gen and len(gen["questions"]) >= 1
        q0 = gen["questions"][0]
        assert "question" in q0 and "options" in q0

        # Build answers as dict {index: answer}
        answers = {}
        for idx, q in enumerate(gen["questions"]):
            opts = q["options"] if isinstance(q["options"], list) else list(q["options"].values())
            answers[str(idx)] = opts[0]

        test_id = gen.get("test_id") or gen.get("id") or "test_local"
        submit_body = {
            "test_id": test_id,
            "category": "Quantitative",
            "difficulty": "Easy",
            "questions": gen["questions"],
            "answers": answers,
            "time_taken_seconds": 30,
        }
        sr = student_session.post(f"{API}/aptitude/submit", json=submit_body, timeout=60)
        assert sr.status_code == 200, sr.text
        sd = sr.json()
        for k in ["score", "accuracy"]:
            assert k in sd, f"missing {k}"

        # attempts
        ar = student_session.get(f"{API}/aptitude/attempts", timeout=15)
        assert ar.status_code == 200
        assert isinstance(ar.json(), list)


# ---------- INTERVIEW ----------
class TestInterview:
    def test_full_interview_flow(self, student_session):
        r = student_session.post(
            f"{API}/interview/start",
            json={"interview_type": "Technical", "role": "Software Engineer"},
            timeout=LONG,
        )
        assert r.status_code == 200, r.text
        d = r.json()
        assert "session_id" in d
        assert "question" in d or "message" in d
        sid = d["session_id"]

        # 2 message turns
        for i in range(2):
            mr = student_session.post(
                f"{API}/interview/message",
                json={"session_id": sid, "message": f"This is my answer {i}."},
                timeout=LONG,
            )
            assert mr.status_code == 200, mr.text
            md = mr.json()
            assert "question" in md or "message" in md

        # Evaluate
        er = student_session.post(f"{API}/interview/{sid}/evaluate", timeout=LONG)
        assert er.status_code == 200, er.text
        ed = er.json()
        for k in ["communication", "technical", "confidence", "overall_score"]:
            assert k in ed, f"missing {k}"


# ---------- RESUME ----------
class TestResume:
    def test_analyze_txt_resume(self, student_session):
        content = (
            b"John Doe\nSoftware Engineer\n\nSkills: Python, FastAPI, React, MongoDB, Docker, AWS, REST APIs, Git, SQL\n"
            b"Experience: Built scalable web apps with FastAPI and React. Led a team of 4 engineers.\n"
            b"Education: B.Tech Computer Science\n"
        )
        files = {"file": ("resume.txt", io.BytesIO(content), "text/plain")}
        r = student_session.post(
            f"{API}/resume/analyze?target_role=Software%20Engineer",
            files=files,
            timeout=LONG,
        )
        assert r.status_code == 200, r.text
        d = r.json()
        for k in ["ats_score", "strength_score", "matched_keywords", "missing_keywords", "suggestions"]:
            assert k in d, f"missing {k}"


# ---------- COMPANIES ----------
class TestCompanies:
    def test_readiness(self, student_session):
        r = student_session.get(f"{API}/companies/readiness", timeout=30)
        assert r.status_code == 200, r.text
        d = r.json()
        assert "components" in d and "companies" in d
        assert isinstance(d["companies"], list) and len(d["companies"]) >= 6


# ---------- LEADERBOARD ----------
class TestLeaderboard:
    def test_leaderboard_public(self):
        r = requests.get(f"{API}/leaderboard", timeout=15)
        assert r.status_code == 200
        d = r.json()
        assert isinstance(d, list) or (isinstance(d, dict) and "leaderboard" in d)


# ---------- MENTOR ----------
class TestMentor:
    def test_mentor_chat(self, student_session):
        r = student_session.post(
            f"{API}/mentor/chat",
            json={"message": "How do I prepare for FAANG interviews?"},
            timeout=LONG,
        )
        assert r.status_code == 200, r.text
        d = r.json()
        assert "session_id" in d
        assert "message" in d or "reply" in d or "response" in d

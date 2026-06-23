"""Iteration 3: Coding, Forum, QuestionBank, Recommendations, Roadmap, Leaderboard filters, Mentor SSE."""
import os, uuid, time, json
import pytest, requests

BASE_URL = os.environ.get("REACT_APP_BACKEND_URL", "https://aptitude-ai-5.preview.emergentagent.com").rstrip("/")
API = f"{BASE_URL}/api"

STUDENT = ("student@intellihire.com", "Student@123")
ADMIN = ("admin@intellihire.com", "Admin@123")


def _login(creds):
    s = requests.Session()
    r = s.post(f"{API}/auth/login", json={"email": creds[0], "password": creds[1]}, timeout=30)
    assert r.status_code == 200, f"Login failed: {r.status_code} {r.text}"
    return s


@pytest.fixture(scope="session")
def student():
    return _login(STUDENT)


@pytest.fixture(scope="session")
def admin():
    return _login(ADMIN)


# ---------- Coding ----------
class TestCoding:
    def test_problems_list(self):
        r = requests.get(f"{API}/code/problems", timeout=15)
        assert r.status_code == 200
        data = r.json()
        assert isinstance(data, list) and len(data) >= 3
        ids = [p["id"] for p in data]
        assert "sum-two" in ids

    def test_problem_detail(self):
        r = requests.get(f"{API}/code/problems/sum-two", timeout=15)
        assert r.status_code == 200
        d = r.json()
        assert d["id"] == "sum-two"
        assert "title" in d and "difficulty" in d

    def test_problem_not_found(self):
        r = requests.get(f"{API}/code/problems/nonexistent-xyz", timeout=15)
        assert r.status_code == 404

    def test_code_run_python(self, student):
        # Piston may be rate-limited -> accept 502 as graceful failure
        r = student.post(f"{API}/code/run", json={
            "language": "python", "code": "print('hello')", "stdin": ""
        }, timeout=45)
        assert r.status_code in (200, 502), f"unexpected: {r.status_code} {r.text}"
        if r.status_code == 200:
            d = r.json()
            assert "stdout" in d

    def test_code_submit_shape(self, student):
        r = student.post(f"{API}/code/submit", json={
            "problem_id": "sum-two", "language": "python",
            "code": "a,b=map(int,input().split())\nprint(a+b)"
        }, timeout=60)
        # Either runs and returns passed/total, or 502 graceful
        assert r.status_code in (200, 502), f"unexpected: {r.status_code} {r.text}"
        if r.status_code == 200:
            d = r.json()
            for k in ["passed", "total", "results", "score"]:
                assert k in d

    def test_code_run_requires_auth(self):
        r = requests.post(f"{API}/code/run", json={"language": "python", "code": "x=1"}, timeout=15)
        assert r.status_code in (401, 403)


# ---------- Forum ----------
class TestForum:
    def test_forum_list(self):
        r = requests.get(f"{API}/forum/threads", timeout=15)
        assert r.status_code == 200
        assert isinstance(r.json(), list)

    def test_forum_create_requires_auth(self):
        r = requests.post(f"{API}/forum/threads", json={"title": "x", "body": "y"}, timeout=15)
        assert r.status_code in (401, 403)

    def test_forum_create_and_reply(self, student):
        title = f"TEST_thread_{uuid.uuid4().hex[:6]}"
        cr = student.post(f"{API}/forum/threads",
                          json={"title": title, "body": "Discussion body", "category": "general"},
                          timeout=15)
        assert cr.status_code == 200, cr.text
        td = cr.json()
        tid = td["id"]
        assert td["title"] == title

        # GET detail
        gr = student.get(f"{API}/forum/threads/{tid}", timeout=15)
        assert gr.status_code == 200
        gd = gr.json()
        assert "thread" in gd and "posts" in gd
        assert gd["thread"]["id"] == tid
        assert isinstance(gd["posts"], list)

        # Reply
        pr = student.post(f"{API}/forum/threads/{tid}/posts",
                          json={"body": "first reply"}, timeout=15)
        assert pr.status_code == 200, pr.text
        pd = pr.json()
        assert pd["body"] == "first reply"

        # Verify post added
        gr2 = student.get(f"{API}/forum/threads/{tid}", timeout=15)
        assert any(p["id"] == pd["id"] for p in gr2.json()["posts"])

    def test_forum_thread_not_found(self):
        r = requests.get(f"{API}/forum/threads/no-such-id", timeout=15)
        assert r.status_code == 404


# ---------- Admin Question Bank ----------
class TestQuestionBank:
    def test_student_forbidden(self, student):
        r = student.get(f"{API}/admin/questions", timeout=15)
        assert r.status_code in (401, 403)

    def test_admin_list(self, admin):
        r = admin.get(f"{API}/admin/questions", timeout=15)
        assert r.status_code == 200
        assert isinstance(r.json(), list)

    def test_admin_validate_options_count(self, admin):
        r = admin.post(f"{API}/admin/questions", json={
            "category": "quantitative", "difficulty": "easy",
            "question": "TEST 2+2?", "options": ["3", "4"], "correct_index": 1
        }, timeout=15)
        assert r.status_code == 400

    def test_admin_validate_correct_index(self, admin):
        r = admin.post(f"{API}/admin/questions", json={
            "category": "quantitative", "difficulty": "easy",
            "question": "TEST?", "options": ["a", "b", "c", "d"], "correct_index": 9
        }, timeout=15)
        assert r.status_code == 400

    def test_admin_crud(self, admin):
        # CREATE
        body = {"category": "quantitative", "difficulty": "easy",
                "question": "TEST_q_what is 2+2?", "options": ["3", "4", "5", "6"],
                "correct_index": 1, "explanation": "basic"}
        cr = admin.post(f"{API}/admin/questions", json=body, timeout=15)
        assert cr.status_code == 200, cr.text
        cd = cr.json()
        qid = cd["id"]
        assert cd["question"] == body["question"]

        # GET list contains it
        lr = admin.get(f"{API}/admin/questions", timeout=15)
        assert any(q["id"] == qid for q in lr.json())

        # UPDATE
        body2 = {**body, "explanation": "updated"}
        ur = admin.put(f"{API}/admin/questions/{qid}", json=body2, timeout=15)
        assert ur.status_code == 200

        # DELETE
        dr = admin.delete(f"{API}/admin/questions/{qid}", timeout=15)
        assert dr.status_code == 200

        # Verify gone
        lr2 = admin.get(f"{API}/admin/questions", timeout=15)
        assert not any(q["id"] == qid for q in lr2.json())


# ---------- Recommendations ----------
class TestRecommendations:
    def test_recs_shape(self, student):
        r = student.get(f"{API}/learning/recommendations", timeout=30)
        assert r.status_code == 200
        d = r.json()
        assert isinstance(d, list)
        if d:
            rec = d[0]
            for k in ["type", "category", "topic", "reason"]:
                assert k in rec


# ---------- Roadmap ----------
class TestRoadmap:
    def test_roadmap_generate(self, student):
        r = student.post(f"{API}/roadmap/generate",
                         json={"target_company": "Google", "current_level": "intermediate", "weeks": 4},
                         timeout=90)
        assert r.status_code == 200, r.text
        d = r.json()
        assert "weeks" in d
        assert isinstance(d["weeks"], list) and len(d["weeks"]) >= 1
        assert "projects" in d and "key_skills" in d


# ---------- Leaderboard filters ----------
class TestLeaderboardFilters:
    def test_default(self):
        r = requests.get(f"{API}/leaderboard", timeout=15)
        assert r.status_code == 200

    def test_period_week(self):
        r = requests.get(f"{API}/leaderboard?period=week", timeout=15)
        assert r.status_code == 200

    def test_period_month(self):
        r = requests.get(f"{API}/leaderboard?period=month", timeout=15)
        assert r.status_code == 200

    def test_college_filter(self):
        r = requests.get(f"{API}/leaderboard?college=IIT", timeout=15)
        assert r.status_code == 200


# ---------- Mentor SSE ----------
class TestMentorStream:
    def test_sse_stream(self, student):
        r = student.get(f"{API}/mentor/stream?message=hi", timeout=60, stream=True)
        assert r.status_code == 200
        ctype = r.headers.get("content-type", "")
        assert "text/event-stream" in ctype, f"got {ctype}"
        seen_meta = False
        deadline = time.time() + 30
        for line in r.iter_lines(decode_unicode=True):
            if time.time() > deadline:
                break
            if not line:
                continue
            if line.startswith("data:"):
                payload = line[5:].strip()
                try:
                    obj = json.loads(payload)
                except Exception:
                    continue
                if obj.get("type") == "meta":
                    seen_meta = True
                if obj.get("type") == "done":
                    break
        r.close()
        assert seen_meta, "did not receive meta event"

    def test_sse_requires_auth(self):
        r = requests.get(f"{API}/mentor/stream?message=hi", timeout=15)
        assert r.status_code in (401, 403)

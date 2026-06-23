from email.mime import message
import os
import google.generativeai as genai

from prompt_toolkit import prompt
from dotenv import load_dotenv
from pathlib import Path

load_dotenv()

ROOT_DIR = Path(__file__).parent

GEMINI_API_KEY = os.getenv("GEMINI_API_KEY")

genai.configure(api_key=GEMINI_API_KEY)

model = genai.GenerativeModel("gemini-2.5-flash")

import os
import io
import json
import uuid
import logging
import bcrypt
import jwt
from datetime import datetime, timezone, timedelta
from typing import Optional, List, Annotated
from fastapi import FastAPI, APIRouter, HTTPException, Request, Response, Depends, UploadFile, File
from fastapi.middleware.cors import CORSMiddleware
from sse_starlette.sse import EventSourceResponse
from motor.motor_asyncio import AsyncIOMotorClient
from pydantic import BaseModel, Field, EmailStr
from pypdf import PdfReader
from docx import Document as DocxDocument
import google.generativeai as genai
from fastapi.responses import StreamingResponse
import httpx
import asyncio
import resend

# ---------- Setup ----------
logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(levelname)s - %(message)s')
logger = logging.getLogger(__name__)

mongo_url = os.environ['MONGO_URL']
db_name = os.environ['DB_NAME']
client = AsyncIOMotorClient(mongo_url)
db = client[db_name]

JWT_SECRET = os.environ['JWT_SECRET']
JWT_ALG = "HS256"
import google.generativeai as genai

GEMINI_API_KEY = os.environ["GEMINI_API_KEY"]

genai.configure(api_key=GEMINI_API_KEY)

model = genai.GenerativeModel("gemini-2.5-flash")
RESEND_API_KEY = os.environ.get('RESEND_API_KEY', '')
SENDER_EMAIL = os.environ.get('SENDER_EMAIL', 'onboarding@resend.dev')
FRONTEND_URL = os.environ.get('FRONTEND_PUBLIC_URL', 'http://localhost:3000')
if RESEND_API_KEY:
    resend.api_key = RESEND_API_KEY

async def send_email_safe(to: str, subject: str, html: str):
    """Send email via Resend; never raises — logs failures."""
    if not RESEND_API_KEY or not to:
        logger.info(f"[email skipped] to={to} subject={subject}")
        return
    try:
        params = {"from": SENDER_EMAIL, "to": [to], "subject": subject, "html": html}
        result = await asyncio.to_thread(resend.Emails.send, params)
        logger.info(f"[email sent] to={to} id={result.get('id') if isinstance(result, dict) else result}")
    except Exception as e:
        logger.error(f"[email failed] to={to} err={e}")

app = FastAPI(title="IntelliHire API")
api = APIRouter(prefix="/api")

# ---------- Helpers ----------
def hash_password(pw: str) -> str:
    return bcrypt.hashpw(pw.encode(), bcrypt.gensalt()).decode()

def verify_password(pw: str, hashed: str) -> bool:
    try:
        return bcrypt.checkpw(pw.encode(), hashed.encode())
    except Exception:
        return False

def create_access_token(uid: str, email: str) -> str:
    payload = {"sub": uid, "email": email, "type": "access",
               "exp": datetime.now(timezone.utc) + timedelta(minutes=60*24)}
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALG)

def create_refresh_token(uid: str) -> str:
    payload = {"sub": uid, "type": "refresh",
               "exp": datetime.now(timezone.utc) + timedelta(days=7)}
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALG)

def set_auth_cookies(response: Response, access: str, refresh: str):
    response.set_cookie("access_token", access, httponly=True, secure=True, samesite="none",
                        max_age=60*60*24, path="/")
    response.set_cookie("refresh_token", refresh, httponly=True, secure=True, samesite="none",
                        max_age=60*60*24*7, path="/")

def clean_user(u: dict) -> dict:
    return {"id": u["id"], "email": u["email"], "name": u.get("name", ""),
            "role": u.get("role", "student"), "college": u.get("college", "")}

async def get_current_user(request: Request) -> dict:
    token = request.cookies.get("access_token")
    if not token:
        auth = request.headers.get("Authorization", "")
        if auth.startswith("Bearer "):
            token = auth[7:]
    if not token:
        raise HTTPException(status_code=401, detail="Not authenticated")
    try:
        payload = jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALG])
        if payload.get("type") != "access":
            raise HTTPException(status_code=401, detail="Invalid token type")
        user = await db.users.find_one({"id": payload["sub"]}, {"_id": 0})
        if not user:
            raise HTTPException(status_code=401, detail="User not found")
        return user
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Token expired")
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="Invalid token")

async def require_admin(user=Depends(get_current_user)) -> dict:
    if user.get("role") != "admin":
        raise HTTPException(status_code=403, detail="Admin only")
    return user

# ---------- Models ----------
class RegisterIn(BaseModel):
    name: str
    email: EmailStr
    password: str
    college: Optional[str] = ""

class LoginIn(BaseModel):
    email: EmailStr
    password: str

class AptitudeGenerateIn(BaseModel):
    category: str  # quantitative | logical | verbal | data_interpretation
    difficulty: str = "medium"  # easy | medium | hard
    count: int = 5

class AptitudeSubmitIn(BaseModel):
    test_id: str
    answers: dict  # {question_index: chosen_option_index}
    time_taken_seconds: int

class InterviewStartIn(BaseModel):
    interview_type: str  # hr | technical | behavioral
    role: Optional[str] = "Software Engineer"

class InterviewMessageIn(BaseModel):
    session_id: str
    message: str

class MentorChatIn(BaseModel):
    message: str
    session_id: Optional[str] = None

# ---------- LLM Helpers ----------
async def llm_json(system: str, prompt: str, session: str) -> dict:
    full_prompt = f"""
    SYSTEM:
    {system}

    USER:
    {prompt}
    """

    response = model.generate_content(full_prompt)
    text = response.text

    s = text.find("{")
    e = text.rfind("}")

    if s == -1 or e == -1:
        s = text.find("[")
        e = text.rfind("]")

    try:
        return json.loads(text[s:e+1])
    except Exception:
        logger.error(f"JSON parse failed: {text[:300]}")
        raise HTTPException(
            status_code=500,
            detail="AI response could not be parsed"
        )


async def llm_text(system: str, prompt: str, session: str) -> str:
    full_prompt = f"""
    SYSTEM:
    {system}

    USER:
    {prompt}
    """

    response = model.generate_content(full_prompt)
    return response.text


# ---------- Auth Routes ----------
@api.post("/auth/register")
async def register(body: RegisterIn, response: Response):
    email = body.email.lower()
    if await db.users.find_one({"email": email}):
        raise HTTPException(status_code=400, detail="Email already registered")
    uid = str(uuid.uuid4())
    user = {
        "id": uid, "email": email, "name": body.name,
        "password_hash": hash_password(body.password),
        "role": "student", "college": body.college or "",
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
    await db.users.insert_one(user)
    access = create_access_token(uid, email)
    refresh = create_refresh_token(uid)
    set_auth_cookies(response, access, refresh)
    return {"user": clean_user(user), "access_token": access}

@api.post("/auth/login")
async def login(body: LoginIn, response: Response):
    email = body.email.lower()
    user = await db.users.find_one({"email": email})
    if not user or not verify_password(body.password, user["password_hash"]):
        raise HTTPException(status_code=401, detail="Invalid email or password")
    if user.get("suspended"):
        raise HTTPException(status_code=403, detail="Account suspended. Contact admin.")
    access = create_access_token(user["id"], email)
    refresh = create_refresh_token(user["id"])
    set_auth_cookies(response, access, refresh)
    return {"user": clean_user(user), "access_token": access}

@api.post("/auth/logout")
async def logout(response: Response):
    response.delete_cookie("access_token", path="/")
    response.delete_cookie("refresh_token", path="/")
    return {"ok": True}

@api.get("/auth/me")
async def me(user=Depends(get_current_user)):
    return clean_user(user)

# ---------- Dashboard ----------
@api.get("/dashboard/stats")
async def dashboard_stats(user=Depends(get_current_user)):
    uid = user["id"]
    attempts = await db.aptitude_attempts.find({"user_id": uid}, {"_id": 0}).to_list(1000)
    interviews = await db.interview_sessions.find({"user_id": uid}, {"_id": 0}).to_list(1000)
    resumes = await db.resume_analyses.find({"user_id": uid}, {"_id": 0}).sort("created_at", -1).to_list(10)

    apt_scores = [a["score"] for a in attempts]
    apt_acc = [a["accuracy"] for a in attempts]
    int_scores = [i["overall_score"] for i in interviews if i.get("overall_score")]

    highest = max(apt_scores) if apt_scores else 0
    avg = round(sum(apt_scores)/len(apt_scores), 1) if apt_scores else 0
    best_acc = max(apt_acc) if apt_acc else 0
    avg_int = round(sum(int_scores)/len(int_scores), 1) if int_scores else 0

    # progress series (last 10)
    series = [{"label": a["category"][:3].upper(), "score": a["score"],
               "accuracy": a["accuracy"], "date": a["created_at"]}
              for a in attempts[-10:]]

    # weakest category insight
    cat_scores = {}
    for a in attempts:
        cat_scores.setdefault(a["category"], []).append(a["accuracy"])
    weakest = None
    if cat_scores:
        weakest = min(cat_scores.items(), key=lambda kv: sum(kv[1])/len(kv[1]))[0]

    insights = []
    if len(apt_scores) >= 2:
        if apt_scores[-1] > apt_scores[-2]:
            insights.append({"type": "good", "text": "Performance is improving — keep it up."})
        else:
            insights.append({"type": "warn", "text": "Recent score dipped. Review weak topics."})
    if best_acc >= 80:
        insights.append({"type": "good", "text": "Accuracy above average. Great focus."})
    if weakest:
        insights.append({"type": "info", "text": f"Weakest area: {weakest.replace('_',' ').title()}"})
    if avg_int and avg_int >= 75:
        insights.append({"type": "good", "text": "Strong interview performance."})

    latest_resume = resumes[0] if resumes else None

    return {
        "highest_score": highest, "average_score": avg,
        "total_tests": len(attempts), "best_accuracy": best_acc,
        "avg_interview_score": avg_int, "total_interviews": len(interviews),
        "progress_series": series, "insights": insights,
        "weakest_category": weakest,
        "latest_ats": latest_resume["ats_score"] if latest_resume else None,
    }

# ---------- Aptitude ----------
APTITUDE_CATEGORIES = {
    "quantitative": "Quantitative Aptitude (arithmetic, percentages, ratios, time-speed-distance, profit-loss)",
    "logical": "Logical Reasoning (puzzles, sequences, blood relations, syllogisms, coding-decoding)",
    "verbal": "Verbal Ability (synonyms, antonyms, sentence correction, reading comprehension)",
    "data_interpretation": "Data Interpretation (tables, bar/pie charts, line graphs analysis)",
}

@api.get("/aptitude/categories")
async def aptitude_categories():
    return [{"id": k, "name": v.split("(")[0].strip(), "description": v} for k, v in APTITUDE_CATEGORIES.items()]

@api.post("/aptitude/generate")
async def aptitude_generate(body: AptitudeGenerateIn, user=Depends(get_current_user)):
    cat = body.category.lower().replace(" ", "_")
    if cat not in APTITUDE_CATEGORIES:
        raise HTTPException(status_code=400, detail="Invalid category")
    body.category = cat
    count = max(3, min(body.count, 10))
    system = "You are an expert aptitude test designer for campus placement preparation. Output strict JSON only, no prose."
    prompt = f"""Generate {count} unique multiple-choice questions for "{APTITUDE_CATEGORIES[body.category]}" at {body.difficulty} difficulty.

Return ONLY a JSON object of this exact shape:
{{"questions":[{{"question":"...","options":["A","B","C","D"],"correct_index":0,"explanation":"..."}}]}}

Rules: 4 options each, correct_index is 0-3, explanation is brief (1-2 lines)."""
    data = await llm_json(system, prompt, f"apt-{user['id']}-{uuid.uuid4()}")
    qs = data.get("questions", [])
    if not qs:
        raise HTTPException(status_code=500, detail="No questions generated")
    test_id = str(uuid.uuid4())
    doc = {
        "id": test_id, "user_id": user["id"], "category": body.category,
        "difficulty": body.difficulty, "questions": qs,
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
    await db.aptitude_tests.insert_one(doc)
    # Return without correct_index/explanation
    safe_qs = [{"question": q["question"], "options": q["options"]} for q in qs]
    return {"test_id": test_id, "category": body.category, "difficulty": body.difficulty, "questions": safe_qs}

@api.post("/aptitude/submit")
async def aptitude_submit(body: AptitudeSubmitIn, user=Depends(get_current_user)):
    test = await db.aptitude_tests.find_one({"id": body.test_id, "user_id": user["id"]}, {"_id": 0})
    if not test:
        raise HTTPException(status_code=404, detail="Test not found")
    qs = test["questions"]
    total = len(qs)
    correct = 0
    detail = []
    for i, q in enumerate(qs):
        chosen = body.answers.get(str(i), body.answers.get(i, -1))
        try:
            chosen = int(chosen)
        except Exception:
            chosen = -1
        is_correct = chosen == q["correct_index"]
        if is_correct:
            correct += 1
        detail.append({
            "question": q["question"], "options": q["options"],
            "correct_index": q["correct_index"], "chosen_index": chosen,
            "is_correct": is_correct, "explanation": q.get("explanation", "")
        })
    accuracy = round(correct / total * 100, 1) if total else 0
    avg_time = body.time_taken_seconds / total if total else 0
    # speed score: faster = better. Normalize: 30s/q = 100, 90s/q = 40
    speed = max(0, min(100, round(100 - (avg_time - 30) * (60/60), 1)))
    score = round(accuracy * 0.7 + speed * 0.3, 1)
    attempt = {
        "id": str(uuid.uuid4()), "user_id": user["id"], "test_id": body.test_id,
        "category": test["category"], "difficulty": test["difficulty"],
        "total": total, "correct": correct,
        "accuracy": accuracy, "speed_score": speed, "score": score,
        "time_taken_seconds": body.time_taken_seconds,
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
    await db.aptitude_attempts.insert_one(attempt)
    return {
        "attempt_id": attempt["id"], "total": total, "correct": correct,
        "accuracy": accuracy, "speed_score": speed, "score": score,
        "details": detail,
    }

@api.get("/aptitude/attempts")
async def aptitude_attempts(user=Depends(get_current_user)):
    items = await db.aptitude_attempts.find({"user_id": user["id"]}, {"_id": 0}).sort("created_at", -1).to_list(50)
    return items

# ---------- Interview ----------
@api.post("/interview/start")
async def interview_start(body: InterviewStartIn, user=Depends(get_current_user)):
    sid = str(uuid.uuid4())
    system = f"""You are an expert {body.interview_type} interviewer for the {body.role} role at top tech companies.
Conduct a realistic interview: ask one question at a time. Keep questions focused and progressive (intro → core → wrap-up).
Stay strictly in character as an interviewer. Do NOT evaluate the candidate during the conversation — only ask.
After 5 candidate responses, end with: "Thank you, that concludes our interview."
Return ONLY the interviewer line (no JSON, no markdown)."""
    opener = await llm_text(system, "Start the interview with your first question (warm intro). One question only.", sid)
    doc = {
        "id": sid, "user_id": user["id"], "interview_type": body.interview_type,
        "role": body.role, "system": system, "status": "active",
        "messages": [{"role": "assistant", "content": opener}],
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
    await db.interview_sessions.insert_one(doc)
    return {"session_id": sid, "message": opener}

@api.post("/interview/message")
async def interview_message(body: InterviewMessageIn, user=Depends(get_current_user)):
    sess = await db.interview_sessions.find_one({"id": body.session_id, "user_id": user["id"]}, {"_id": 0})
    if not sess:
        raise HTTPException(status_code=404, detail="Session not found")
    if sess["status"] != "active":
        raise HTTPException(status_code=400, detail="Interview is over")
    # build conversation as a single prompt
    history = sess["messages"] + [{"role": "user", "content": body.message}]
    convo = "\n".join([f"{'Interviewer' if m['role']=='assistant' else 'Candidate'}: {m['content']}" for m in history])
    user_turns = sum(1 for m in history if m["role"] == "user")
    if user_turns >= 5:
        reply = "Thank you, that concludes our interview."
        status = "ended"
    else:
        reply = await llm_text(sess["system"], convo + "\n\nInterviewer:", body.session_id)
        status = "active"
    history.append({"role": "assistant", "content": reply})
    await db.interview_sessions.update_one(
        {"id": body.session_id},
        {"$set": {"messages": history, "status": status}}
    )
    return {"message": reply, "status": status, "turns": user_turns}

@api.post("/interview/{session_id}/evaluate")
async def interview_evaluate(session_id: str, user=Depends(get_current_user)):
    sess = await db.interview_sessions.find_one({"id": session_id, "user_id": user["id"]}, {"_id": 0})
    if not sess:
        raise HTTPException(status_code=404, detail="Session not found")
    if sess.get("overall_score"):
        return {"overall_score": sess["overall_score"], "communication": sess["communication"],
                "technical": sess["technical"], "confidence": sess["confidence"],
                "suggestions": sess["suggestions"]}
    transcript = "\n".join([f"{'Interviewer' if m['role']=='assistant' else 'Candidate'}: {m['content']}" for m in sess["messages"]])
    system = "You are a senior hiring panel evaluator. Output strict JSON only."
    prompt = f"""Evaluate this {sess['interview_type']} interview transcript for a {sess['role']} role.

Transcript:
{transcript}

Return ONLY this JSON shape:
{{"communication": 0-100, "technical": 0-100, "confidence": 0-100, "overall_score": 0-100, "suggestions": ["...", "..."]}}
The overall_score should be a weighted blend. Suggestions: 3-5 concrete improvement tips."""
    data = await llm_json(system, prompt, session_id + "-eval")
    update = {
        "overall_score": float(data.get("overall_score", 0)),
        "communication": float(data.get("communication", 0)),
        "technical": float(data.get("technical", 0)),
        "confidence": float(data.get("confidence", 0)),
        "suggestions": data.get("suggestions", []),
        "status": "ended",
    }
    await db.interview_sessions.update_one({"id": session_id}, {"$set": update})
    return update

@api.get("/interview/sessions")
async def interview_sessions(user=Depends(get_current_user)):
    items = await db.interview_sessions.find(
        {"user_id": user["id"]},
        {"_id": 0, "system": 0}
    ).sort("created_at", -1).to_list(50)
    return items

# ---------- Resume Analyzer ----------
def extract_text(content: bytes, filename: str) -> str:
    name = filename.lower()
    if name.endswith(".pdf"):
        reader = PdfReader(io.BytesIO(content))
        return "\n".join((p.extract_text() or "") for p in reader.pages)
    if name.endswith(".docx"):
        doc = DocxDocument(io.BytesIO(content))
        return "\n".join(p.text for p in doc.paragraphs)
    if name.endswith(".txt"):
        return content.decode("utf-8", errors="ignore")
    raise HTTPException(status_code=400, detail="Only PDF, DOCX, or TXT supported")

@api.post("/resume/analyze")
async def resume_analyze(
    file: UploadFile = File(...),
    target_role: str = "Software Engineer",
    user=Depends(get_current_user),
):
    content = await file.read()
    if len(content) > 5 * 1024 * 1024:
        raise HTTPException(status_code=400, detail="File too large (max 5MB)")
    text = extract_text(content, file.filename)
    if len(text.strip()) < 50:
        raise HTTPException(status_code=400, detail="Resume text could not be extracted")
    system = "You are an expert ATS (Applicant Tracking System) resume reviewer. Output strict JSON only."
    prompt = f"""Analyze this resume for the target role: "{target_role}".

Resume text:
\"\"\"
{text[:8000]}
\"\"\"

Return ONLY this JSON shape:
{{
  "ats_score": 0-100,
  "strength_score": 0-100,
  "matched_keywords": ["...", "..."],
  "missing_keywords": ["...", "..."],
  "skill_gaps": ["...", "..."],
  "weak_sections": ["...", "..."],
  "formatting_issues": ["...", "..."],
  "suggestions": ["...", "...", "..."],
  "summary": "2-line overall verdict"
}}"""
    data = await llm_json(system, prompt, f"resume-{user['id']}-{uuid.uuid4()}")
    doc = {
        "id": str(uuid.uuid4()), "user_id": user["id"],
        "filename": file.filename, "target_role": target_role,
        "ats_score": float(data.get("ats_score", 0)),
        "strength_score": float(data.get("strength_score", 0)),
        "matched_keywords": data.get("matched_keywords", []),
        "missing_keywords": data.get("missing_keywords", []),
        "skill_gaps": data.get("skill_gaps", []),
        "weak_sections": data.get("weak_sections", []),
        "formatting_issues": data.get("formatting_issues", []),
        "suggestions": data.get("suggestions", []),
        "summary": data.get("summary", ""),
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
    await db.resume_analyses.insert_one(doc)
    out = {k: v for k, v in doc.items() if k not in ("user_id", "_id")}
    return out

@api.get("/resume/history")
async def resume_history(user=Depends(get_current_user)):
    items = await db.resume_analyses.find({"user_id": user["id"]}, {"_id": 0}).sort("created_at", -1).to_list(20)
    return items

# ---------- Companies Readiness ----------
COMPANIES = [
    {"id": "google", "name": "Google", "tier": "tier1", "weights": {"coding": 0.45, "aptitude": 0.20, "interview": 0.25, "resume": 0.10}, "threshold": 85},
    {"id": "amazon", "name": "Amazon", "tier": "tier1", "weights": {"coding": 0.40, "aptitude": 0.20, "interview": 0.30, "resume": 0.10}, "threshold": 80},
    {"id": "microsoft", "name": "Microsoft", "tier": "tier1", "weights": {"coding": 0.40, "aptitude": 0.25, "interview": 0.25, "resume": 0.10}, "threshold": 80},
    {"id": "infosys", "name": "Infosys", "tier": "tier2", "weights": {"coding": 0.25, "aptitude": 0.40, "interview": 0.20, "resume": 0.15}, "threshold": 60},
    {"id": "tcs", "name": "TCS", "tier": "tier2", "weights": {"coding": 0.20, "aptitude": 0.45, "interview": 0.20, "resume": 0.15}, "threshold": 55},
    {"id": "accenture", "name": "Accenture", "tier": "tier2", "weights": {"coding": 0.25, "aptitude": 0.35, "interview": 0.25, "resume": 0.15}, "threshold": 60},
]

@api.get("/companies/readiness")
async def companies_readiness(user=Depends(get_current_user)):
    uid = user["id"]
    attempts = await db.aptitude_attempts.find({"user_id": uid}, {"_id": 0}).to_list(1000)
    interviews = await db.interview_sessions.find({"user_id": uid, "overall_score": {"$exists": True}}, {"_id": 0}).to_list(100)
    resumes = await db.resume_analyses.find({"user_id": uid}, {"_id": 0}).sort("created_at", -1).to_list(5)

    apt = round(sum(a["score"] for a in attempts) / len(attempts), 1) if attempts else 0
    interview = round(sum(i["overall_score"] for i in interviews) / len(interviews), 1) if interviews else 0
    resume = round(sum(r["ats_score"] for r in resumes) / len(resumes), 1) if resumes else 0
    # No coding module yet: derive a placeholder from aptitude+interview
    coding = round((apt * 0.5 + interview * 0.5), 1) if (apt or interview) else 0

    out = []
    for c in COMPANIES:
        w = c["weights"]
        score = round(coding * w["coding"] + apt * w["aptitude"] + interview * w["interview"] + resume * w["resume"], 1)
        status = "ready" if score >= c["threshold"] else ("close" if score >= c["threshold"] - 15 else "prep")
        out.append({"id": c["id"], "name": c["name"], "tier": c["tier"],
                    "readiness": score, "threshold": c["threshold"], "status": status})
    return {
        "components": {"coding": coding, "aptitude": apt, "interview": interview, "resume": resume},
        "companies": out,
    }

# ---------- Leaderboard ----------
@api.get("/leaderboard")
async def leaderboard(period: str = "all", college: str = ""):
    match = {}
    if period == "week":
        cutoff = (datetime.now(timezone.utc) - timedelta(days=7)).isoformat()
        match["created_at"] = {"$gte": cutoff}
    elif period == "month":
        cutoff = (datetime.now(timezone.utc) - timedelta(days=30)).isoformat()
        match["created_at"] = {"$gte": cutoff}
    pipeline = []
    if match: pipeline.append({"$match": match})
    pipeline += [
        {"$group": {"_id": "$user_id", "total_score": {"$sum": "$score"},
                    "tests": {"$sum": 1}, "avg_accuracy": {"$avg": "$accuracy"}}},
        {"$sort": {"total_score": -1}},
        {"$limit": 100},
    ]
    cursor = db.aptitude_attempts.aggregate(pipeline)
    rows = await cursor.to_list(100)
    out = []
    for r in rows:
        u = await db.users.find_one({"id": r["_id"]}, {"_id": 0, "name": 1, "college": 1})
        if not u: continue
        if college and college.lower() not in (u.get("college", "").lower()): continue
        out.append({"rank": 0, "name": u.get("name", "Anon"), "college": u.get("college", ""),
                    "total_score": round(r["total_score"], 1),
                    "tests": r["tests"], "avg_accuracy": round(r["avg_accuracy"], 1)})
    for i, r in enumerate(out, start=1): r["rank"] = i
    return out[:50]

# ---------- Career Mentor ----------
@api.post("/mentor/chat")
async def mentor_chat(body: MentorChatIn, user=Depends(get_current_user)):
    sid = body.session_id or str(uuid.uuid4())
    # Gather user context for personalization
    attempts = await db.aptitude_attempts.find({"user_id": user["id"]}, {"_id": 0}).sort("created_at", -1).to_list(20)
    avg = round(sum(a["score"] for a in attempts)/len(attempts), 1) if attempts else 0
    context = f"Student: {user.get('name','')} | Aptitude tests: {len(attempts)} | Avg score: {avg}"
    system = f"""You are IntelliHire's AI Career Mentor — pragmatic, motivating, concise.
Help students prepare for campus placements: DSA, aptitude, system design (basic), interviews, resume, company-specific tips.
Personalize using context. Keep answers under 200 words unless asked. Use bullet points for plans/roadmaps.
{context}"""
    reply = await llm_text(system, body.message, sid)
    await db.mentor_chats.insert_one({
        "user_id": user["id"], "session_id": sid,
        "user_message": body.message, "assistant_message": reply,
        "created_at": datetime.now(timezone.utc).isoformat(),
    })
    return {"session_id": sid, "message": reply}

@api.get("/mentor/history")
async def mentor_history(user=Depends(get_current_user)):
    items = await db.mentor_chats.find({"user_id": user["id"]}, {"_id": 0}).sort("created_at", 1).to_list(200)
    return items

# ---------- Admin ----------
@api.get("/admin/overview")
async def admin_overview(admin=Depends(require_admin)):
    total_users = await db.users.count_documents({})
    total_students = await db.users.count_documents({"role": "student"})
    total_attempts = await db.aptitude_attempts.count_documents({})
    total_interviews = await db.interview_sessions.count_documents({})
    total_resumes = await db.resume_analyses.count_documents({})

    # avg accuracy across platform
    pipeline = [{"$group": {"_id": None, "avg_acc": {"$avg": "$accuracy"}, "avg_score": {"$avg": "$score"}}}]
    agg = await db.aptitude_attempts.aggregate(pipeline).to_list(1)
    avg_acc = round(agg[0]["avg_acc"], 1) if agg else 0
    avg_score = round(agg[0]["avg_score"], 1) if agg else 0

    # category distribution
    cat_pipeline = [{"$group": {"_id": "$category", "count": {"$sum": 1}, "avg_acc": {"$avg": "$accuracy"}}}]
    cats = await db.aptitude_attempts.aggregate(cat_pipeline).to_list(20)
    category_stats = [{"category": c["_id"], "attempts": c["count"], "avg_accuracy": round(c["avg_acc"], 1)} for c in cats]

    # signups by day (last 14 days) — bucket from created_at ISO strings
    users = await db.users.find({}, {"_id": 0, "created_at": 1}).to_list(10000)
    from collections import Counter
    buckets = Counter()
    for u in users:
        ca = u.get("created_at", "")
        if ca:
            buckets[ca[:10]] += 1
    signup_series = sorted([{"date": d, "count": c} for d, c in buckets.items()], key=lambda x: x["date"])[-14:]

    return {
        "totals": {
            "users": total_users, "students": total_students,
            "attempts": total_attempts, "interviews": total_interviews, "resumes": total_resumes,
        },
        "averages": {"accuracy": avg_acc, "score": avg_score},
        "category_stats": category_stats,
        "signup_series": signup_series,
    }

@api.get("/admin/users")
async def admin_users(admin=Depends(require_admin), q: str = ""):
    query = {}
    if q:
        query = {"$or": [{"email": {"$regex": q, "$options": "i"}}, {"name": {"$regex": q, "$options": "i"}}]}
    users = await db.users.find(query, {"_id": 0, "password_hash": 0}).sort("created_at", -1).to_list(500)
    # enrich with attempt count
    out = []
    for u in users:
        attempts = await db.aptitude_attempts.count_documents({"user_id": u["id"]})
        interviews = await db.interview_sessions.count_documents({"user_id": u["id"]})
        out.append({**u, "attempts": attempts, "interviews": interviews})
    return out

@api.delete("/admin/users/{user_id}")
async def admin_delete_user(user_id: str, admin=Depends(require_admin)):
    if user_id == admin["id"]:
        raise HTTPException(status_code=400, detail="Cannot delete yourself")
    target = await db.users.find_one({"id": user_id})
    if not target:
        raise HTTPException(status_code=404, detail="User not found")
    if target.get("role") == "admin":
        raise HTTPException(status_code=400, detail="Cannot delete admin")
    await db.users.delete_one({"id": user_id})
    await db.aptitude_attempts.delete_many({"user_id": user_id})
    await db.interview_sessions.delete_many({"user_id": user_id})
    await db.resume_analyses.delete_many({"user_id": user_id})
    await db.mentor_chats.delete_many({"user_id": user_id})
    return {"ok": True}

class SuspendIn(BaseModel):
    suspended: bool

@api.patch("/admin/users/{user_id}/suspend")
async def admin_suspend_user(user_id: str, body: SuspendIn, admin=Depends(require_admin)):
    if user_id == admin["id"]:
        raise HTTPException(status_code=400, detail="Cannot suspend yourself")
    res = await db.users.update_one({"id": user_id}, {"$set": {"suspended": body.suspended}})
    if res.matched_count == 0:
        raise HTTPException(status_code=404, detail="User not found")
    return {"ok": True, "suspended": body.suspended}

@api.get("/admin/activity")
async def admin_activity(admin=Depends(require_admin)):
    attempts = await db.aptitude_attempts.find({}, {"_id": 0}).sort("created_at", -1).limit(20).to_list(20)
    out = []
    for a in attempts:
        u = await db.users.find_one({"id": a["user_id"]}, {"_id": 0, "name": 1, "email": 1})
        out.append({
            "user": u.get("name", "?") if u else "?",
            "email": u.get("email", "") if u else "",
            "category": a["category"], "score": a["score"],
            "accuracy": a["accuracy"], "created_at": a["created_at"],
        })
    return out

# ---------- Startup ----------
# (admin block above)

# ---------- Coding Platform ----------
PISTON_URL = "https://emkc.org/api/v2/piston/execute"
PISTON_LANGS = {
    "python": {"language": "python", "version": "3.10.0"},
    "java": {"language": "java", "version": "15.0.2"},
    "c": {"language": "c", "version": "10.2.0"},
}

CODING_PROBLEMS = [
    {
        "id": "reverse-string", "title": "Reverse String", "difficulty": "easy",
        "description": "Read a string from stdin and print its reverse.",
        "examples": [{"input": "hello", "output": "olleh"}],
        "test_cases": [{"input": "hello", "expected": "olleh"}, {"input": "world", "expected": "dlrow"}, {"input": "ab", "expected": "ba"}],
        "starter": {
            "python": "s = input()\nprint(s[::-1])",
            "java": "import java.util.Scanner;\npublic class Main {\n  public static void main(String[] args) {\n    Scanner sc = new Scanner(System.in);\n    String s = sc.nextLine();\n    System.out.println(new StringBuilder(s).reverse().toString());\n  }\n}",
            "c": "#include <stdio.h>\n#include <string.h>\nint main() {\n  char s[1000]; scanf(\"%s\", s);\n  int n = strlen(s);\n  for(int i=n-1;i>=0;i--) putchar(s[i]);\n  putchar('\\n'); return 0;\n}",
        },
    },
    {
        "id": "sum-two", "title": "Sum of Two Numbers", "difficulty": "easy",
        "description": "Read two integers separated by a space and print their sum.",
        "examples": [{"input": "3 5", "output": "8"}],
        "test_cases": [{"input": "3 5", "expected": "8"}, {"input": "-2 10", "expected": "8"}, {"input": "100 200", "expected": "300"}],
        "starter": {
            "python": "a, b = map(int, input().split())\nprint(a + b)",
            "java": "import java.util.Scanner;\npublic class Main { public static void main(String[] a){ Scanner s=new Scanner(System.in); int x=s.nextInt(),y=s.nextInt(); System.out.println(x+y);} }",
            "c": "#include <stdio.h>\nint main(){int a,b;scanf(\"%d %d\",&a,&b);printf(\"%d\\n\",a+b);return 0;}",
        },
    },
    {
        "id": "fizzbuzz", "title": "FizzBuzz Line", "difficulty": "medium",
        "description": "Read N and print on one line, space-separated, the FizzBuzz sequence for 1..N. Use 'Fizz' for multiples of 3, 'Buzz' for 5, 'FizzBuzz' for 15.",
        "examples": [{"input": "5", "output": "1 2 Fizz 4 Buzz"}],
        "test_cases": [{"input": "5", "expected": "1 2 Fizz 4 Buzz"}, {"input": "15", "expected": "1 2 Fizz 4 Buzz Fizz 7 8 Fizz Buzz 11 Fizz 13 14 FizzBuzz"}],
        "starter": {
            "python": "n=int(input())\nout=[]\nfor i in range(1,n+1):\n  s=''\n  if i%3==0: s+='Fizz'\n  if i%5==0: s+='Buzz'\n  out.append(s or str(i))\nprint(' '.join(out))",
            "java": "import java.util.*;\npublic class Main{public static void main(String[]a){Scanner s=new Scanner(System.in);int n=s.nextInt();StringBuilder b=new StringBuilder();for(int i=1;i<=n;i++){String x=\"\";if(i%3==0)x+=\"Fizz\";if(i%5==0)x+=\"Buzz\";if(x.isEmpty())x=String.valueOf(i);b.append(x);if(i<n)b.append(' ');}System.out.println(b);}}",
            "c": "#include <stdio.h>\nint main(){int n;scanf(\"%d\",&n);for(int i=1;i<=n;i++){int p=0;if(i%3==0){printf(\"Fizz\");p=1;}if(i%5==0){printf(\"Buzz\");p=1;}if(!p)printf(\"%d\",i);if(i<n)putchar(' ');}putchar('\\n');return 0;}",
        },
    },
]

class CodeRunIn(BaseModel):
    language: str
    code: str
    stdin: Optional[str] = ""

class CodeSubmitIn(BaseModel):
    problem_id: str
    language: str
    code: str

async def piston_run(language: str, code: str, stdin: str = "") -> dict:
    lang_cfg = PISTON_LANGS.get(language)
    if not lang_cfg:
        raise HTTPException(status_code=400, detail="Unsupported language")
    payload = {**lang_cfg, "files": [{"content": code}], "stdin": stdin, "run_timeout": 5000}
    async with httpx.AsyncClient(timeout=30) as cx:
        try:
            r = await cx.post(PISTON_URL, json=payload)
        except Exception as e:
            raise HTTPException(status_code=502, detail=f"Code runner unavailable: {e}")
        if r.status_code != 200:
            raise HTTPException(status_code=502, detail=f"Code runner unavailable ({r.status_code})")
        try:
            return r.json()
        except Exception:
            raise HTTPException(status_code=502, detail="Code runner returned non-JSON (likely rate-limited). Try again shortly.")

@api.get("/code/problems")
async def code_problems():
    return [{"id": p["id"], "title": p["title"], "difficulty": p["difficulty"]} for p in CODING_PROBLEMS]

@api.get("/code/problems/{pid}")
async def code_problem(pid: str):
    p = next((x for x in CODING_PROBLEMS if x["id"] == pid), None)
    if not p:
        raise HTTPException(status_code=404, detail="Problem not found")
    return {k: v for k, v in p.items() if k != "test_cases"}

@api.post("/code/run")
async def code_run(body: CodeRunIn, user=Depends(get_current_user)):
    result = await piston_run(body.language, body.code, body.stdin or "")
    run = result.get("run", {})
    return {"stdout": run.get("stdout", ""), "stderr": run.get("stderr", ""), "code": run.get("code"), "signal": run.get("signal"), "compile_output": result.get("compile", {}).get("stderr", "")}

@api.post("/code/submit")
async def code_submit(body: CodeSubmitIn, user=Depends(get_current_user)):
    p = next((x for x in CODING_PROBLEMS if x["id"] == body.problem_id), None)
    if not p:
        raise HTTPException(status_code=404, detail="Problem not found")
    results = []
    passed = 0
    for tc in p["test_cases"]:
        out = await piston_run(body.language, body.code, tc["input"])
        actual = (out.get("run", {}).get("stdout", "") or "").strip()
        expected = tc["expected"].strip()
        ok = actual == expected
        if ok:
            passed += 1
        results.append({"input": tc["input"], "expected": expected, "actual": actual, "passed": ok,
                        "stderr": out.get("run", {}).get("stderr", "")})
    total = len(p["test_cases"])
    score = round(passed / total * 100, 1) if total else 0
    sub = {
        "id": str(uuid.uuid4()), "user_id": user["id"], "problem_id": p["id"],
        "language": body.language, "passed": passed, "total": total, "score": score,
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
    await db.coding_submissions.insert_one(sub)
    return {"passed": passed, "total": total, "score": score, "results": results}

# ---------- Mentor SSE Streaming ----------
@api.get("/mentor/stream")
async def mentor_stream(message: str, session_id: str = "", user=Depends(get_current_user)):
    sid = session_id or str(uuid.uuid4())
    attempts = await db.aptitude_attempts.count_documents({"user_id": user["id"]})
    system = f"""You are IntelliHire's AI Career Mentor — pragmatic, motivating, concise.
Help students prepare for campus placements. Personalize. Keep answers under 200 words.
Student: {user.get('name','')} | Tests taken: {attempts}"""

    async def event_gen():
        yield f"data: {json.dumps({'type':'meta','session_id':sid})}\n\n"
        try:
            print("MENTOR HIT")
            print("QUESTION =", message)

            response = model.generate_content(
                f"{system}\n\nUser Question:\n{message}"
            )

            print("RAW RESPONSE =", response)

            full = response.text

            print("TEXT =", full)

            yield f"data: {json.dumps({'type':'delta','content':full})}\n\n"
        except Exception as e:
            print("GEMINI ERROR =", str(e))
            yield f"data: {json.dumps({'type':'error','content':str(e)})}\n\n"
            full = ""
    return StreamingResponse(
        event_gen(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "X-Accel-Buffering": "no"
        }
    )

# ---------- Forum (Group Discussion) ----------
class ThreadIn(BaseModel):
    title: str
    body: str
    category: Optional[str] = "general"

class PostIn(BaseModel):
    body: str

@api.get("/forum/threads")
async def forum_threads(category: str = ""):
    q = {"category": category} if category else {}
    threads = await db.forum_threads.find(q, {"_id": 0}).sort("last_activity", -1).to_list(100)
    return threads

@api.post("/forum/threads")
async def forum_create_thread(body: ThreadIn, user=Depends(get_current_user)):
    tid = str(uuid.uuid4())
    now = datetime.now(timezone.utc).isoformat()
    doc = {"id": tid, "title": body.title, "body": body.body, "category": body.category or "general",
           "author_id": user["id"], "author_name": user.get("name", ""), "author_college": user.get("college", ""),
           "created_at": now, "last_activity": now, "post_count": 0}
    await db.forum_threads.insert_one(doc)
    return {k: v for k, v in doc.items() if k != "_id"}

@api.get("/forum/threads/{tid}")
async def forum_thread(tid: str):
    t = await db.forum_threads.find_one({"id": tid}, {"_id": 0})
    if not t:
        raise HTTPException(status_code=404, detail="Thread not found")
    posts = await db.forum_posts.find({"thread_id": tid}, {"_id": 0}).sort("created_at", 1).to_list(500)
    return {"thread": t, "posts": posts}

@api.post("/forum/threads/{tid}/posts")
async def forum_post(tid: str, body: PostIn, user=Depends(get_current_user)):
    t = await db.forum_threads.find_one({"id": tid})
    if not t:
        raise HTTPException(status_code=404, detail="Thread not found")
    now = datetime.now(timezone.utc).isoformat()
    post = {"id": str(uuid.uuid4()), "thread_id": tid, "author_id": user["id"],
            "author_name": user.get("name", ""), "author_college": user.get("college", ""),
            "body": body.body, "created_at": now}
    await db.forum_posts.insert_one(post)
    await db.forum_threads.update_one({"id": tid}, {"$set": {"last_activity": now}, "$inc": {"post_count": 1}})

    # Notify: thread author + everyone who replied, except the current poster
    notify_ids = {t["author_id"]}
    posts = await db.forum_posts.find({"thread_id": tid}, {"_id": 0, "author_id": 1}).to_list(500)
    notify_ids.update(p["author_id"] for p in posts)
    notify_ids.discard(user["id"])
    if notify_ids:
        recipients = await db.users.find({"id": {"$in": list(notify_ids)}, "suspended": {"$ne": True}},
                                          {"_id": 0, "email": 1, "name": 1}).to_list(200)
        thread_url = f"{FRONTEND_URL}/app/forum"
        safe_body = (body.body[:300] + "...") if len(body.body) > 300 else body.body
        html = f"""<div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;border:2px solid #0A0A0A;padding:24px;background:#fff">
  <div style="font-size:11px;letter-spacing:2px;color:#52525B;font-weight:700">INTELLIHIRE · FORUM</div>
  <h2 style="margin:8px 0 16px;font-size:22px;color:#0A0A0A">New reply on "{t['title']}"</h2>
  <div style="background:#FAFAFA;border:1px solid #0A0A0A;padding:12px 14px;margin-bottom:16px">
    <div style="font-size:12px;color:#52525B;margin-bottom:6px"><strong>{user.get('name','A student')}</strong> wrote:</div>
    <div style="font-size:14px;color:#0A0A0A;white-space:pre-wrap">{safe_body}</div>
  </div>
  <a href="{thread_url}" style="display:inline-block;background:#FF3B30;color:#fff;text-decoration:none;padding:10px 18px;border:2px solid #0A0A0A;font-weight:700;text-transform:uppercase;font-size:13px">View Thread →</a>
  <div style="margin-top:24px;font-size:11px;color:#999">You're getting this because you participated in this thread on IntelliHire.</div>
</div>"""
        # fire and forget — don't await one by one in the request critical path
        async def fan_out():
            for u in recipients:
                await send_email_safe(u["email"], f"New reply: {t['title']}", html)
        asyncio.create_task(fan_out())

    return {k: v for k, v in post.items() if k != "_id"}

# ---------- Question Bank (Admin CRUD) ----------
class QuestionIn(BaseModel):
    category: str
    difficulty: str = "medium"
    question: str
    options: List[str]
    correct_index: int
    explanation: Optional[str] = ""

@api.get("/admin/questions")
async def list_questions(admin=Depends(require_admin), category: str = "", difficulty: str = ""):
    q = {}
    if category: q["category"] = category
    if difficulty: q["difficulty"] = difficulty
    items = await db.question_bank.find(q, {"_id": 0}).sort("created_at", -1).to_list(500)
    return items

@api.post("/admin/questions")
async def create_question(body: QuestionIn, admin=Depends(require_admin)):
    if len(body.options) != 4 or not (0 <= body.correct_index <= 3):
        raise HTTPException(status_code=400, detail="Provide 4 options and a valid correct_index 0-3")
    doc = body.model_dump()
    doc["id"] = str(uuid.uuid4())
    doc["created_at"] = datetime.now(timezone.utc).isoformat()
    await db.question_bank.insert_one(doc)
    return {k: v for k, v in doc.items() if k != "_id"}

@api.put("/admin/questions/{qid}")
async def update_question(qid: str, body: QuestionIn, admin=Depends(require_admin)):
    res = await db.question_bank.update_one({"id": qid}, {"$set": body.model_dump()})
    if res.matched_count == 0:
        raise HTTPException(status_code=404, detail="Question not found")
    return {"ok": True}

@api.delete("/admin/questions/{qid}")
async def delete_question(qid: str, admin=Depends(require_admin)):
    await db.question_bank.delete_one({"id": qid})
    return {"ok": True}

# ---------- Adaptive Learning ----------
@api.get("/learning/recommendations")
async def learning_recommendations(user=Depends(get_current_user)):
    attempts = await db.aptitude_attempts.find({"user_id": user["id"]}, {"_id": 0}).to_list(100)
    recs = []
    cat_scores = {}
    for a in attempts:
        cat_scores.setdefault(a["category"], []).append(a["accuracy"])
    weakest = sorted(cat_scores.items(), key=lambda kv: sum(kv[1])/len(kv[1])) if cat_scores else []
    topic_map = {
        "quantitative": ["Percentages", "Time-Speed-Distance", "Profit & Loss", "Ratios & Proportions"],
        "logical": ["Blood Relations", "Syllogisms", "Coding-Decoding", "Series Completion"],
        "verbal": ["Reading Comprehension", "Sentence Correction", "Synonyms & Antonyms"],
        "data_interpretation": ["Pie Charts", "Bar Graphs", "Tables", "Caselets"],
    }
    for cat, _ in weakest[:2]:
        for t in topic_map.get(cat, []):
            recs.append({"type": "aptitude", "category": cat, "topic": t,
                         "reason": f"Boost weak area: {cat.replace('_', ' ')}"})
    interviews = await db.interview_sessions.count_documents({"user_id": user["id"]})
    if interviews < 3:
        recs.append({"type": "interview", "category": "interview", "topic": "Take 3 mock interviews",
                     "reason": "Build interview confidence"})
    resumes = await db.resume_analyses.count_documents({"user_id": user["id"]})
    if resumes == 0:
        recs.append({"type": "resume", "category": "resume", "topic": "Analyze your resume",
                     "reason": "Establish ATS baseline"})
    subs = await db.coding_submissions.count_documents({"user_id": user["id"]})
    if subs < 3:
        recs.append({"type": "coding", "category": "coding", "topic": "Solve 3 coding problems",
                     "reason": "Tier-1 companies weight coding heavily"})
    return recs

# ---------- Roadmap Generator ----------
class RoadmapIn(BaseModel):
    target_company: str
    current_level: str  # beginner | intermediate | advanced
    weeks: int = 8

@api.post("/roadmap/generate")
async def roadmap_generate(body: RoadmapIn, user=Depends(get_current_user)):
    weeks = max(2, min(body.weeks, 16))
    system = "You are a strict placement coach. Output JSON only."
    prompt = f"""Generate a {weeks}-week personalized prep roadmap for targeting {body.target_company} as a {body.current_level} student.

Return ONLY this JSON:
{{"weeks":[{{"week":1,"focus":"...","topics":["...","..."],"tasks":["...","..."],"deliverable":"..."}}],"projects":["...","..."],"key_skills":["...","..."]}}

Be concrete. Tasks should be measurable (e.g., "Solve 30 array problems on LeetCode")."""
    data = await llm_json(system, prompt, f"roadmap-{user['id']}-{uuid.uuid4()}")
    doc = {"id": str(uuid.uuid4()), "user_id": user["id"], "target_company": body.target_company,
           "current_level": body.current_level, "weeks": weeks, "data": data,
           "created_at": datetime.now(timezone.utc).isoformat()}
    await db.roadmaps.insert_one(doc)
    return {"id": doc["id"], **data}

# ---------- Startup ----------
@app.on_event("startup")
async def on_startup():
    await db.users.create_index("email", unique=True)
    await db.aptitude_attempts.create_index("user_id")
    await db.interview_sessions.create_index("user_id")
    await db.resume_analyses.create_index("user_id")
    # Seed admin and a test student
    seeds = [
        (os.environ.get("ADMIN_EMAIL", "admin@intellihire.com"),
         os.environ.get("ADMIN_PASSWORD", "Admin@123"),
         "Admin", "admin", ""),
        ("student@intellihire.com", "Student@123", "Test Student", "student", "IIT Bombay"),
    ]
    for email, pw, name, role, college in seeds:
        existing = await db.users.find_one({"email": email})
        if not existing:
            await db.users.insert_one({
                "id": str(uuid.uuid4()), "email": email, "name": name,
                "password_hash": hash_password(pw), "role": role, "college": college,
                "created_at": datetime.now(timezone.utc).isoformat(),
            })
        elif not verify_password(pw, existing["password_hash"]):
            await db.users.update_one({"email": email}, {"$set": {"password_hash": hash_password(pw)}})
    logger.info("IntelliHire startup complete")

@app.on_event("shutdown")
async def on_shutdown():
    client.close()

# Register router
app.include_router(api)

# CORS — allow_credentials needs explicit origins. We mirror origin via regex.
app.add_middleware(
    CORSMiddleware,
    allow_origin_regex=".*",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
if __name__ == "__main__":
    import uvicorn

    uvicorn.run(
        "server:app",
        host="0.0.0.0",
        port=8000,
        reload=True
    )
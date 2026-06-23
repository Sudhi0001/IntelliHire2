# IntelliHire — PRD

## Original Problem Statement
IntelliHire is a full-stack AI-powered placement preparation platform for college students.
It evaluates candidates via aptitude tests, AI interviews, resume analysis, and produces
a company-readiness score across Google, Amazon, Microsoft, Infosys, TCS, Accenture.

## Architecture
- Frontend: React 19 + Tailwind + Shadcn + Recharts + sonner + @phosphor-icons (Neo-brutalist design)
- Backend: FastAPI + Motor (MongoDB async)
- AI: Claude Sonnet 4.5 (claude-sonnet-4-5-20250929) via Emergent Universal LLM Key
- Auth: JWT in httpOnly cookies (SameSite=None, Secure)

## User Persona
- Final-year college students preparing for campus placements.

## Core Requirements (Static)
- Multi-module assessment: aptitude / AI interview / resume
- Personalized analytics + dashboard
- Company readiness scoring
- Leaderboard
- AI career mentor

## Implemented (Feb 2026)
### Day 1
- Auth, Dashboard, Aptitude, AI Interview, Resume, Companies, Leaderboard, Mentor, Admin (overview/users/activity)

### Day 2 — Product hardening
- ✅ Coding platform (Python/Java/C) via Piston public API: 3 problems, run with stdin, submit-all-cases scoring
- ✅ Mentor SSE streaming (real-time token-by-token responses)
- ✅ Group discussion Forum (threads + replies, category filter, post counts)
- ✅ Admin Question Bank CRUD (add/delete custom MCQs)
- ✅ Resume history viewer (tab in Resume page)
- ✅ Adaptive learning recommendations (weakest-area-first, surfaces on Dashboard)
- ✅ AI Roadmap generator (target company + level + weeks → personalized plan)
- ✅ Leaderboard filters: All/Month/Week period + college search
- ✅ Selection contrast fix across dark backgrounds (yellow highlight + dark text)
- ⚠️ Piston public API is rate-limited; non-JSON responses now return a friendly 502 instead of crashing

## Backlog
### P1
- Coding assessment platform (Java/Python/C editor + test cases)
- Streaming responses for mentor + interview (SSE)
- Resume history view UI
- Admin dashboard (user mgmt, question mgmt)

### P2
- Adaptive learning recommendations engine
- AI Roadmap generator
- Weekly/Monthly leaderboards
- College-only leaderboard filter
- Email verification on register
- Password reset flow

## Test Credentials
- admin@intellihire.com / Admin@123
- student@intellihire.com / Student@123

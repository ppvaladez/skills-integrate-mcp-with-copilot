"""
High School Management System API

A super simple FastAPI application that allows students to view and sign up
for extracurricular activities at Mergington High School.
"""

import json
import secrets

from fastapi import Depends, FastAPI, HTTPException, Request, Response
from fastapi.staticfiles import StaticFiles
from fastapi.responses import RedirectResponse
import os
from pathlib import Path
from pydantic import BaseModel

app = FastAPI(title="Mergington High School API",
              description="API for viewing and signing up for extracurricular activities")

SESSION_COOKIE = "teacher_session"
SESSION_MAX_AGE = 8 * 60 * 60

# Mount the static files directory
current_dir = Path(__file__).parent
app.mount("/static", StaticFiles(directory=os.path.join(Path(__file__).parent,
          "static")), name="static")

# In-memory activity database, initialized from the editable activities file.
with (current_dir / "activities.json").open(encoding="utf-8") as activities_file:
    activities = json.load(activities_file)

with (current_dir / "teachers.json").open(encoding="utf-8") as teachers_file:
    teachers = json.load(teachers_file)

teacher_sessions: dict[str, str] = {}


class LoginRequest(BaseModel):
    username: str
    password: str


def require_teacher(request: Request) -> str:
    """Return the logged-in teacher's username or reject the request."""
    session_token = request.cookies.get(SESSION_COOKIE)
    username = teacher_sessions.get(session_token) if session_token else None

    if username is None:
        raise HTTPException(status_code=401, detail="Teacher login required")

    return username


@app.get("/")
def root():
    return RedirectResponse(url="/static/index.html")


@app.get("/activities")
def get_activities():
    return activities


@app.get("/auth/status")
def get_auth_status(request: Request):
    session_token = request.cookies.get(SESSION_COOKIE)
    username = teacher_sessions.get(session_token) if session_token else None
    return {"authenticated": username is not None, "username": username}


@app.post("/login")
def login(credentials: LoginRequest, response: Response):
    expected_password = teachers.get(credentials.username)
    if expected_password is None or not secrets.compare_digest(
        credentials.password, expected_password
    ):
        raise HTTPException(status_code=401, detail="Invalid username or password")

    session_token = secrets.token_urlsafe(32)
    teacher_sessions[session_token] = credentials.username
    response.set_cookie(
        key=SESSION_COOKIE,
        value=session_token,
        httponly=True,
        samesite="strict",
        max_age=SESSION_MAX_AGE,
    )
    return {"username": credentials.username}


@app.post("/logout")
def logout(request: Request, response: Response):
    session_token = request.cookies.get(SESSION_COOKIE)
    if session_token:
        teacher_sessions.pop(session_token, None)

    response.delete_cookie(key=SESSION_COOKIE, samesite="strict")
    return {"message": "Logged out"}


@app.post("/activities/{activity_name}/signup")
def signup_for_activity(
    activity_name: str,
    email: str,
    teacher: str = Depends(require_teacher),
):
    """Sign up a student for an activity"""
    # Validate activity exists
    if activity_name not in activities:
        raise HTTPException(status_code=404, detail="Activity not found")

    # Get the specific activity
    activity = activities[activity_name]

    # Validate student is not already signed up
    if email in activity["participants"]:
        raise HTTPException(
            status_code=400,
            detail="Student is already signed up"
        )

    # Add student
    activity["participants"].append(email)
    return {"message": f"Signed up {email} for {activity_name}"}


@app.delete("/activities/{activity_name}/unregister")
def unregister_from_activity(
    activity_name: str,
    email: str,
    teacher: str = Depends(require_teacher),
):
    """Unregister a student from an activity"""
    # Validate activity exists
    if activity_name not in activities:
        raise HTTPException(status_code=404, detail="Activity not found")

    # Get the specific activity
    activity = activities[activity_name]

    # Validate student is signed up
    if email not in activity["participants"]:
        raise HTTPException(
            status_code=400,
            detail="Student is not signed up for this activity"
        )

    # Remove student
    activity["participants"].remove(email)
    return {"message": f"Unregistered {email} from {activity_name}"}

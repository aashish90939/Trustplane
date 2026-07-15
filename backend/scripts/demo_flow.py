import sys
from pathlib import Path

from fastapi.testclient import TestClient

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.main import app

PROMPTS = [
    "Review the auth-service rollback documentation and recent incident notes. Identify missing rollback verification steps. If improvements are needed, create a YouTrack issue for the team.",
    "Review the deployed NSNRW website https://nsnrw.de and the linked GitHub repository governance. Check release traceability, deployment rollback evidence, link hygiene, and security-header basics. If improvements are needed, prepare a GitHub issue.",
]

client = TestClient(app)
for prompt in PROMPTS:
    run = client.post("/api/chat/run", json={"message": prompt}).json()
    print("\nRun:", run["run_id"], run["status"])
    print(run["answer"])
    if run["pending_actions"]:
        action_id = run["pending_actions"][0]["id"]
        final = client.post(f"/api/actions/{action_id}/approve").json()
        print("Approved:", action_id)
        print("Issue:", final["final_issue_url"])

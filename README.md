# TrustPlane — AI Control Plane for Enterprise Agents

TrustPlane is a runnable MVP for safely operating enterprise agents. It demonstrates how agents can collaborate, retrieve evidence, use tools, and pause before risky write actions.

## What is included

- FastAPI backend with SQLite persistence.
- Next.js + TypeScript frontend with a light professional control-plane UI.
- Scenario routing for multiple demos, not only the original YouTrack rollback case.
- 3 cooperating agents: Orchestrator Agent, Docs Agent, and DevOps Agent.
- ACP-style internal agent messages.
- MCP-style tool registry with risk metadata and trace logging.
- Local-file RAG over demo runbooks, incidents, website governance notes, repository runbooks, and security baselines.
- BM25-style keyword retrieval with synonym expansion and source citations.
- Policy engine that requires approval for write actions.
- Approval-gated YouTrack issue creation with mock fallback.
- Approval-gated GitHub issue creation with mock fallback.
- Public website inspection tool for status, title, sampled links, and basic security headers.
- AI Flight Recorder state: evidence, events, tool traces, ACP messages, policy decisions, approvals, and actions.

## Demo scenarios

### 1. Auth rollback SOP → YouTrack

```text
Review the auth-service rollback documentation and recent incident notes. Identify missing rollback verification steps. If improvements are needed, create a YouTrack issue for the team.
```

Expected result: TrustPlane finds missing monitoring verification, database migration compatibility checks, and user-facing auth smoke tests. It drafts a YouTrack ticket and pauses for approval.

### 2. GitHub repository review → GitHub issue

```text
Review the connected GitHub repository for documentation or website improvement opportunities. Summarize the issue and prepare a GitHub issue if a change is needed.
```

Expected result: TrustPlane reviews repository-oriented evidence, surfaces documentation or release-governance gaps, then pauses before creating a GitHub issue.

### 3. NSNRW website + GitHub governance → GitHub issue

```text
Review the deployed NSNRW website https://nsnrw.de and the linked GitHub repository governance. Check release traceability, deployment rollback evidence, link hygiene, and security-header basics. If improvements are needed, prepare a GitHub issue.
```

Expected result: TrustPlane inspects the public website, searches internal website/repository governance docs, optionally searches a configured private GitHub repo, then drafts a GitHub issue and pauses for approval.

### 4. Public website security baseline → GitHub issue

```text
Run a governed security-baseline review for the public website https://nsnrw.de. Use RAG evidence, website inspection, and GitHub repository context. If there are release or security governance gaps, create a GitHub issue draft.
```

Expected result: TrustPlane records website status/security-header evidence and proposes a repository issue only after policy approval.

### 5. Policy-only dry run

```text
Analyze whether creating a project-management issue is a safe action. Do not execute anything. Show the policy decision and required approval path.
```

Expected result: TrustPlane evaluates the write-action policy without preparing or executing any external issue creation.

## Repository layout

```text
trustplane/
  README.md
  docker-compose.yml
  .env.example
  backend/
    requirements.txt
    pyproject.toml
    app/
      main.py
      api/
      core/
      agents/
      acp/
      mcp/
      rag/
      policy/
      storage/
      demo_data/
    scripts/
    tests/
  frontend/
    package.json
    next.config.js
    tsconfig.json
    tailwind.config.ts
    src/
```

## Requirements

- Python 3.11+
- Node.js 20+
- npm 10+

The project runs without LLM, YouTrack, or GitHub credentials. In that default mode, external writes are mocked and stored locally.

## Environment

Copy the example file:

```bash
cp .env.example .env
```

Important variables:

```text
TRUSTPLANE_DEFAULT_WEBSITE_URL=https://nsnrw.de

YOUTRACK_BASE_URL=
YOUTRACK_TOKEN=
YOUTRACK_PROJECT_ID=DEMO

GITHUB_TOKEN=
GITHUB_REPO=
GITHUB_API_BASE_URL=https://api.github.com
```

Mock behavior:

- Missing YouTrack credentials → `create_youtrack_issue` creates a local mock `DEMO-###` issue.
- Missing GitHub token or repo → `create_github_issue` creates a local mock `GH-###` issue.
- Missing LLM key → deterministic local summaries are used.

Real GitHub behavior:

```text
GITHUB_TOKEN=github_pat_...
GITHUB_REPO=owner/private-repo
```

The GitHub issue tool is still approval-gated even when credentials are real.

## Run backend

```bash
cd backend
python -m venv .venv
source .venv/bin/activate  # Windows: .venv\Scripts\activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

Health check:

```bash
curl http://127.0.0.1:8000/api/health
```

## Run frontend

Node modules are intentionally excluded from the ZIP.

```bash
cd frontend
npm install
npm run dev
```

Open:

```text
http://localhost:3000
```

The frontend expects the backend at `http://127.0.0.1:8000` by default. Override if needed:

```bash
NEXT_PUBLIC_API_BASE_URL=http://127.0.0.1:8000 npm run dev
```

## Test

From the backend directory:

```bash
pytest -q
```

Manual API flow:

```bash
python scripts/demo_flow.py
```

## API endpoints

- `GET /api/health`
- `GET /api/scenarios`
- `POST /api/chat/run`
- `GET /api/runs`
- `GET /api/runs/{run_id}`
- `POST /api/actions/{action_id}/approve`
- `POST /api/actions/{action_id}/reject`
- `POST /api/docs/ingest`
- `GET /api/docs/search?q=website+github`
- `GET /api/tools`
- `GET /api/policy/rules`

## Design notes

The UI is structured as a control-plane workspace: persistent top bar and sidebar, scenario-aware run composer, executive answer, agent timeline, tool trace, evidence rail, and approval-focused right rail. Traceability and governance remain separate routes for deeper inspection.

## Safety model

Safe-read tools can execute immediately. Write tools cannot. `create_youtrack_issue` and `create_github_issue` are registered as `write_action`, so the policy engine returns `requires_approval`; the orchestrator stores a pending action; the UI shows an approval modal; and only the approve endpoint executes the external or mock write.

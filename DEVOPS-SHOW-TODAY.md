# NammaFix DevOps — Show Today Guide

Application: **NammaFix** (React frontend + FastAPI backend)
Pipeline: GitHub → Jenkins → Test → Build → SonarQube → Docker Build → Docker Push → Docker Pull & Run

## 1. Prerequisites check (do this first)
- [ ] **Docker Desktop** open and showing **Running** (whale icon steady). If not installed/error, fix this first — Docker stages cannot work without it.
- [ ] **Jenkins** open: http://localhost:8080 — login works
- [ ] **SonarQube** open: http://localhost:9000 — login works (installed at `D:\sonarqube`)
- [ ] **GitHub** logged in as `wildcode14` in browser
- [ ] **Docker Hub** account `wildcode14` exists
- Verify in Jenkins: Manage Jenkins → System → SonarQube servers → note the exact **Name**. Earlier it was `SonarQube`. The Jenkinsfile uses `SonarQube` — if your name is different, change only that one word in Jenkinsfile.
- Maven is **not needed** for NammaFix. This is Python + Node, not Java.

## 2. Test locally with Docker Compose (before Jenkins)
Open VS Code folder `nammafix-v2` (the inner one containing `frontend` and `backend`). Terminal:
```
docker --version
docker compose version
docker compose up --build
```
Wait, then open:
- Frontend: http://localhost:5173
- Backend API docs: http://127.0.0.1:8000/docs

Stop with Ctrl+C, then:
```
docker compose down
```
If port already in use: stop old uvicorn / npm run dev terminals first.

## 3. Push code to GitHub
Create repo on github.com named `nammafix` (public). Then in VS Code terminal inside `nammafix-v2`:
```
git init
git add .
git commit -m "NammaFix with Docker Jenkins SonarQube pipeline"
git branch -M main
git remote add origin https://github.com/wildcode14/nammafix.git
git push -u origin main
```
Check on GitHub: Jenkinsfile, docker-compose.yml, sonar-project.properties, backend/Dockerfile, frontend/Dockerfile are visible.
Note: do NOT push node_modules, venv, or .db files — .dockerignore/.gitignore style exclusions help; if git add takes too long, stop and check.

## 4. Create Docker Hub credential in Jenkins (token only into Jenkins, NEVER chat)
1. hub.docker.com → Account Settings → Personal access tokens → Generate new token (Read/Write). Copy it once.
2. Jenkins → Manage Jenkins → Credentials → System → Global → Add Credentials
3. Kind: Username with password. Username: `wildcode14`. Password: paste the Docker Hub token. ID: `dockerhub-credentials`. Save.
4. Never paste this token in chat, code, or Jenkinsfile.

## 5. SonarQube setup check
1. http://localhost:9000 → Projects → Create project manually: key `nammafix`, name `NammaFix` (skip if exists).
2. Jenkins → Manage Jenkins → System → SonarQube servers: Name must match Jenkinsfile (`SonarQube`), URL `http://localhost:9000`, token credential selected.
3. Jenkins needs SonarQube Scanner: Manage Jenkins → Tools → SonarQube Scanner installations, or `sonar-scanner` on PATH. If build fails with "'sonar-scanner' is not recognized", install SonarScanner and add to PATH, restart Jenkins service, Build Now again.

## 6. Create Jenkins job
1. Jenkins → New Item → name: `nammafix-pipeline` → Pipeline → OK
2. Pipeline → Definition: Pipeline script from SCM
3. SCM: Git → Repository URL: `https://github.com/wildcode14/nammafix.git`
4. Branch: `*/main` → Script Path: `Jenkinsfile` → Save
5. Click **Build Now**. Watch stages turn green one by one.

Stages: Checkout → Backend Test → Frontend Build → SonarQube Analysis → Docker Build → Docker Push → Docker Pull & Run

If a stage fails: open Console Output, read the **last error line only**, fix one thing, Build Now again. Do not change many things at once.

## 7. Screenshots to take (for report + sir)
1. Jenkins stage view — all stages green
2. Jenkins Console Output — `SUCCESS` / tests passed lines
3. SonarQube dashboard — NammaFix project, Quality Gate
4. Docker Hub — `wildcode14/nammafix-backend` and `wildcode14/nammafix-frontend` repositories with latest tag
5. NammaFix running at http://localhost:5173 after Docker Pull & Run
6. Terminal `docker ps` showing nammafix-frontend + nammafix-backend containers

## 8. Speakable explanation script (say this)
"Sir, my application is NammaFix, a civic issue reporting system. Frontend is React, backend is FastAPI with SQLite.

I automated the full DevOps pipeline using Jenkins. When code is pushed to GitHub, Jenkins checks out the code, runs backend tests with pytest, builds the frontend, and sends code to SonarQube for quality analysis — bugs, code smells and security issues.

Then Jenkins builds two Docker images, one for backend and one for frontend, and pushes them to Docker Hub. Docker push means uploading the packaged application image to the registry, so anyone can download the exact same version. Docker pull means downloading that image back, and Jenkins runs it with Docker Compose. So the same application runs anywhere without installing Python or Node manually.

This is end-to-end automation: one push triggers test, quality check, packaging, publishing and running — no manual steps."

## 9. Viva one-liners
- **What is Docker image?** "Packaged application with code + dependencies, ready to run anywhere."
- **Image vs container?** "Image is the blueprint; container is the running instance."
- **Docker push?** "Upload image to Docker Hub registry."
- **Docker pull?** "Download image from Docker Hub to local machine."
- **Why Docker?** "Works on my machine problem solved — same environment everywhere."
- **Why Jenkins?** "Automates build, test and deployment on every push — CI/CD."
- **Why SonarQube?** "Static analysis: finds bugs, smells, vulnerabilities before release; Quality Gate pass/fail."
- **What is Jenkinsfile?** "Pipeline as code — stages defined in a file inside the repo."
- **What is docker-compose?** "Runs frontend + backend containers together with one command."
- **Where are secrets?** "In Jenkins credentials, never in code or chat."
- **What if test fails?** "Pipeline stops, Docker image is not built — bad code never reaches Docker Hub."

## 10. Honest notes
- Docker Desktop must be running during Jenkins build, or Docker stages fail.
- Verify SonarQube server name in Jenkins exactly matches Jenkinsfile.
- Classification in NammaFix is keyword rule-based, not ML — say this honestly if asked.
- No admin login yet; add authentication before public deployment.

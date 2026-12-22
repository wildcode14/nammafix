// NammaFix DevOps Pipeline - Jenkins on Windows (bat steps)
// VERIFY before running: SonarQube server name in Jenkins must match
// Manage Jenkins -> System -> SonarQube servers -> Name.
// Earlier builds showed 'SonarQube'. If yours is different, change ONLY that name below.
// Maven is NOT needed for NammaFix (Python + Node project).
// Docker Desktop must be running. Docker Hub credential ID must be 'dockerhub-credentials'.

pipeline {
    agent any

    environment {
        BACKEND_IMAGE  = 'wildcode14/nammafix-backend:latest'
        FRONTEND_IMAGE = 'wildcode14/nammafix-frontend:latest'
    }

    stages {
        stage('Checkout') {
            steps {
                checkout scm
            }
        }

        stage('Backend Test') {
            steps {
                bat 'docker run --rm -v "%CD%\\backend:/app" -w /app python:3.12-slim sh -c "cp -r /app /tmp/app && cd /tmp/app && pip install -r requirements-dev.txt && python -m pytest tests -v"'
            }
        }

        stage('Frontend Build') {
            steps {
                bat 'docker run --rm -v "%CD%\\frontend:/app" -w /app node:20-alpine sh -c "cp -r /app /tmp/app && cd /tmp/app && npm ci && npm run build"'
            }
        }

        stage('SonarQube Analysis') {
            steps {
                // VERIFY NAME: 'SonarQube' must exactly match Jenkins SonarQube server name.
                // Requires SonarQube Scanner plugin + sonar-scanner tool configured in Jenkins,
                // OR sonar-scanner available on PATH. Token comes from Jenkins credential, never hardcoded.
                withSonarQubeEnv('SonarQube') {
                    bat 'docker run --rm -v "%CD%:/usr/src" -w /usr/src -e SONAR_HOST_URL=http://host.docker.internal:9000 -e SONAR_TOKEN=%SONAR_AUTH_TOKEN% sonarsource/sonar-scanner-cli -Dsonar.projectKey=nammafix -Dsonar.projectName=NammaFix'
                }
            }
        }

        stage('Docker Build') {
            steps {
                bat 'docker build -t %BACKEND_IMAGE% ./backend'
                bat 'docker build --build-arg VITE_API_URL=http://127.0.0.1:8000 -t %FRONTEND_IMAGE% ./frontend'
            }
        }

        stage('Docker Push') {
            steps {
                withCredentials([usernamePassword(credentialsId: 'dockerhub-credentials', usernameVariable: 'DOCKER_USER', passwordVariable: 'DOCKER_PASS')]) {
                    bat 'echo %DOCKER_PASS% | docker login -u %DOCKER_USER% --password-stdin'
                    bat 'docker push %BACKEND_IMAGE%'
                    bat 'docker push %FRONTEND_IMAGE%'
                    bat 'docker logout'
                }
            }
        }

        stage('Docker Pull & Run') {
            steps {
                bat 'docker pull %BACKEND_IMAGE%'
                bat 'docker pull %FRONTEND_IMAGE%'
                bat 'docker compose down || exit 0'
                bat 'docker compose up -d'
                bat 'ping -n 6 127.0.0.1 > nul'
                bat 'curl -f http://127.0.0.1:8000/ && curl -f http://127.0.0.1:5173/'
            }
        }
    }

    post {
        success {
            echo 'SUCCESS: NammaFix pipeline complete. Open http://localhost:5173 and http://127.0.0.1:8000/docs'
        }
        failure {
            echo 'FAILED: Open Console Output, copy the LAST error line, fix one thing, Build Now again.'
        }
    }
}

// MangaVerse CI/CD pipeline
//
// Checkout -> Install -> Test/Lint/Build -> Docker build -> (push to Docker Hub)
//          -> Deploy to Kubernetes -> Verify rollout -> Smoke test
//
// Runs out of the box in the Jenkins started by docker-compose.yml
// (docker compose --profile cicd up -d). That Jenkins already has Node.js, the
// Docker CLI (Docker Desktop's daemon via the socket), kubectl, and a
// kubeconfig for Docker Desktop's Kubernetes generated at startup.
//
// REGISTRY parameter:
//   local     (default) images stay on this machine; Docker Desktop's
//             Kubernetes uses them directly. No accounts needed.
//   dockerhub images are pushed to Docker Hub first. Needs a Jenkins
//             credential "dockerhub-creds" (username + access token) and a
//             global env var DOCKERHUB_USER. See docs/JENKINS.md.

pipeline {
  agent any

  options {
    timestamps()
    timeout(time: 30, unit: 'MINUTES')
    disableConcurrentBuilds()
    buildDiscarder(logRotator(numToKeepStr: '20'))
  }

  parameters {
    choice(name: 'REGISTRY', choices: ['local', 'dockerhub'], description: 'local = no accounts needed (images stay on this machine). dockerhub = push to Docker Hub first.')
    booleanParam(name: 'DEPLOY', defaultValue: true, description: 'Deploy to Kubernetes after the tests pass')
  }

  environment {
    K8S_NAMESPACE    = 'mangaverse'
    NPM_CONFIG_FUND  = 'false'
    NPM_CONFIG_AUDIT = 'false'
  }

  stages {
    stage('Checkout') {
      steps {
        checkout scm
        script {
          def shortSha = sh(script: 'git rev-parse --short=7 HEAD', returnStdout: true).trim()
          // Unique, traceable tag: <build number>-<commit>. Never rely only on "latest".
          env.IMAGE_TAG = "${env.BUILD_NUMBER}-${shortSha}"
          env.REGISTRY_MODE = params.REGISTRY ?: 'local'
          env.DEPLOY_ENABLED = (params.DEPLOY == null ? true : params.DEPLOY).toString()

          def prefix = ''
          if (env.REGISTRY_MODE == 'dockerhub') {
            if (!env.DOCKERHUB_USER?.trim()) {
              error('REGISTRY=dockerhub needs DOCKERHUB_USER (Manage Jenkins > System > Global properties > Environment variables).')
            }
            prefix = "${env.DOCKERHUB_USER}/"
          }
          env.BACKEND_IMAGE  = "${prefix}mangaverse-backend"
          env.FRONTEND_IMAGE = "${prefix}mangaverse-frontend"
          currentBuild.displayName = "#${env.BUILD_NUMBER} (${shortSha})"
          currentBuild.description = "registry: ${env.REGISTRY_MODE}, tag: ${env.IMAGE_TAG}"
        }
        echo "Image tag: ${env.IMAGE_TAG} | registry: ${env.REGISTRY_MODE} | deploy: ${env.DEPLOY_ENABLED}"
      }
    }

    stage('Install dependencies') {
      parallel {
        stage('Backend') {
          steps { dir('backend') { sh 'npm ci' } }
        }
        stage('Frontend') {
          steps { dir('frontend') { sh 'npm ci' } }
        }
      }
    }

    stage('Test, lint & build') {
      parallel {
        stage('Backend tests') {
          steps { dir('backend') { sh 'npm run lint && npm test' } }
        }
        stage('Frontend lint & build') {
          steps { dir('frontend') { sh 'npm run lint && npm run build' } }
        }
      }
    }

    stage('Build Docker images') {
      steps {
        sh '''
          docker build --build-arg APP_VERSION="$IMAGE_TAG" \
            -t "$BACKEND_IMAGE:$IMAGE_TAG" -t "$BACKEND_IMAGE:latest" backend
          docker build \
            -t "$FRONTEND_IMAGE:$IMAGE_TAG" -t "$FRONTEND_IMAGE:latest" frontend
        '''
      }
    }

    stage('Push to Docker Hub') {
      when { expression { env.REGISTRY_MODE == 'dockerhub' && env.DEPLOY_ENABLED == 'true' } }
      steps {
        // Single-quoted sh strings: the shell (not Groovy) expands the secret
        // variables, so they never appear in the build log.
        withCredentials([usernamePassword(credentialsId: 'dockerhub-creds',
                                          usernameVariable: 'DH_USER',
                                          passwordVariable: 'DH_TOKEN')]) {
          sh '''
            echo "$DH_TOKEN" | docker login -u "$DH_USER" --password-stdin
            docker push "$BACKEND_IMAGE:$IMAGE_TAG"
            docker push "$FRONTEND_IMAGE:$IMAGE_TAG"
            docker push "$BACKEND_IMAGE:latest"
            docker push "$FRONTEND_IMAGE:latest"
          '''
        }
      }
    }

    stage('Deploy to Kubernetes') {
      when { expression { env.DEPLOY_ENABLED == 'true' } }
      steps {
        sh '''
          kubectl version --request-timeout=10s >/dev/null || {
            echo "Cannot reach Kubernetes. Enable it in Docker Desktop, then: docker compose --profile cicd restart jenkins"; exit 1; }
          kubectl get namespace "$K8S_NAMESPACE" >/dev/null || {
            echo "Namespace $K8S_NAMESPACE missing: deploy the app once first (docs/KUBERNETES.md)"; exit 1; }
          kubectl -n "$K8S_NAMESPACE" set image deployment/backend  backend="$BACKEND_IMAGE:$IMAGE_TAG"
          kubectl -n "$K8S_NAMESPACE" set image deployment/frontend frontend="$FRONTEND_IMAGE:$IMAGE_TAG"
          kubectl -n "$K8S_NAMESPACE" annotate deployment/backend deployment/frontend \
            kubernetes.io/change-cause="Jenkins build $BUILD_NUMBER, image tag $IMAGE_TAG" --overwrite
        '''
      }
    }

    stage('Verify rollout') {
      when { expression { env.DEPLOY_ENABLED == 'true' } }
      steps {
        script {
          try {
            sh '''
              kubectl -n "$K8S_NAMESPACE" rollout status deployment/backend  --timeout=180s
              kubectl -n "$K8S_NAMESPACE" rollout status deployment/frontend --timeout=180s
              kubectl -n "$K8S_NAMESPACE" get pods -o wide
            '''
          } catch (err) {
            echo 'Rollout did not become healthy: rolling back to the previous version.'
            sh '''
              kubectl -n "$K8S_NAMESPACE" rollout undo deployment/backend  || true
              kubectl -n "$K8S_NAMESPACE" rollout undo deployment/frontend || true
            '''
            throw err
          }
        }
      }
    }

    stage('Smoke test') {
      when { expression { env.DEPLOY_ENABLED == 'true' } }
      steps {
        // Goes through the real path: frontend Nginx -> backend Service ->
        // backend pod -> MongoDB, and checks the NEW version is serving.
        sh '''
          for i in 1 2 3 4 5 6; do
            kubectl -n "$K8S_NAMESPACE" exec deploy/frontend -- wget -qO- http://127.0.0.1:8080/api/health > health.json 2>/dev/null \
              && grep -q "\\"version\\":\\"$IMAGE_TAG\\"" health.json && break
            sleep 5
          done
          cat health.json; echo
          grep -q '"db":"connected"' health.json
          grep -q "\\"version\\":\\"$IMAGE_TAG\\"" health.json
          kubectl -n "$K8S_NAMESPACE" exec deploy/frontend -- wget -qO- "http://127.0.0.1:8080/api/manga?limit=1" | grep -q '"total"'
          echo "Smoke test passed: version $IMAGE_TAG is live and serving data."
        '''
      }
    }
  }

  post {
    always {
      script {
        if (env.REGISTRY_MODE == 'dockerhub') {
          sh 'docker logout || true'
        }
      }
      // Keep the 5 newest build images per repository (Kubernetes may still
      // need recent ones for rollbacks); delete older ones to save disk space.
      sh '''
        for repo in "$BACKEND_IMAGE" "$FRONTEND_IMAGE"; do
          [ -n "$repo" ] || continue
          docker images "$repo" --format '{{.Tag}}' | grep -E '^[0-9]+-[0-9a-f]{7}$' | sort -t- -k1,1nr | tail -n +6 |
            while read -r t; do docker image rm "$repo:$t" >/dev/null 2>&1 || true; done
        done
      '''
    }
    success {
      echo "MangaVerse ${env.IMAGE_TAG} built, tested and deployed."
    }
    failure {
      echo 'Pipeline failed: nothing after the failing stage ran, so a broken build is never deployed.'
    }
  }
}

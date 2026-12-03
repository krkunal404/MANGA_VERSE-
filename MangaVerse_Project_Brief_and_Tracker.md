# MangaVerse --- AI Agent Project Brief & DevOps Command Tracker

Use this document as the project brief for your coding agent and as your
working checklist. Replace the placeholders before starting.

------------------------------------------------------------------------

# Part A --- Master prompt for your coding agent

Copy everything inside the prompt block and give it to your coding
agent.

``` text
You are a senior full-stack developer and DevOps engineer. Help me build a complete, beginner-friendly end-to-end DevOps mini project called MangaVerse.

PROJECT GOAL
Build a functional manga discovery and reading website, then containerize it and implement an automated CI/CD pipeline, Kubernetes deployment, and monitoring. This is an educational/college mini project. Prioritize a working, understandable implementation over unnecessary complexity.

IMPORTANT WORKING RULES
1. Work in small, verifiable phases. Do not generate the entire project in one enormous response.
2. Before running commands, explain what each command does, which directory it must run from, and what successful output should look like.
3. I need to run the commands myself. Give commands in copy-paste-ready code blocks for my operating system. Do not assume a command succeeded until I confirm its output.
4. Maintain a COMMAND_LOG.md file in the repository. Every time you ask me to run a command, add it to that file with:
   - command ID
   - phase
   - exact command
   - working directory
   - purpose
   - expected result
   - status: NOT STARTED / RUNNING / DONE / BLOCKED
   - notes or actual error
5. Maintain a PROJECT_STATUS.md file with completed work, current phase, next action, known issues, and decisions made.
6. After each phase, stop and ask me to confirm the result before moving on. If a command fails, troubleshoot that failure before continuing.
7. Never silently skip a failed test or deployment step. Do not mark anything DONE without my confirmation or clear tool evidence.
8. Do not overwrite my files or make destructive changes without explaining the impact and asking first.
9. Never put passwords, API keys, database credentials, Docker Hub tokens, or Kubernetes secrets directly in source code or Git. Use environment variables and secret-management mechanisms. Add .env to .gitignore and provide a safe .env.example.
10. Use pinned or compatible dependency versions where practical, document prerequisites, and keep instructions reproducible.
11. Do not use copyrighted manga scans or scrape sites without permission. Use original, public-domain, or appropriately licensed sample images/content.
12. If you cannot execute commands in my environment, clearly say so and guide me to execute them locally. Never claim a command ran when it did not.

PREFERRED TECHNOLOGY
- Frontend: React with Vite
- Styling: CSS or Tailwind CSS; choose one and explain the choice
- Backend: Node.js with Express
- Database: MongoDB
- Source control: Git and GitHub
- Containerization: Docker; Docker Compose for local development
- CI/CD: Jenkins pipeline using a Jenkinsfile
- Container registry: Docker Hub
- Kubernetes: Minikube for a local cluster
- Monitoring: Prometheus and Grafana
- Application metrics: prom-client for Express
- Optional: Nginx to serve the production frontend

APPLICATION REQUIREMENTS
Build a responsive dark-themed manga platform named MangaVerse.

Core pages and functionality:
1. Home page: featured, popular, and recently updated manga cards.
2. Browse page: manga list with search and genre filters.
3. Manga details page: cover, title, author, description, genres, status, and chapter list.
4. Reader page: display chapter pages vertically with previous/next chapter navigation.
5. Backend REST API for manga, genres, and chapters.
6. Seed script with sample manga metadata and safe sample images.
7. Loading, empty, and error states; basic input validation.
8. Optional admin functionality only after the core application works.

Suggested API routes:
- GET /api/health
- GET /api/manga
- GET /api/manga/:id
- GET /api/manga/:id/chapters
- GET /api/chapters/:id

Add pagination and search if reasonable. Keep the API and frontend configuration environment-based so the frontend can reach the backend in local Docker Compose and Kubernetes.

QUALITY REQUIREMENTS
- Use a clear, maintainable folder structure.
- Add a README with setup, run, test, Docker, CI/CD, Kubernetes, and monitoring instructions.
- Add backend tests and at least basic frontend build validation.
- Add a health endpoint and graceful error handling.
- Add Dockerfiles suitable for local development and production use.
- Use non-root users in production containers where practical.
- Add Kubernetes readiness and liveness probes.
- Add resource requests and limits.
- Store MongoDB data using a PersistentVolumeClaim in Kubernetes.
- Keep secrets out of ConfigMaps and source control.
- Use image tags that identify a commit or build; avoid relying only on the mutable latest tag.

DEVOPS REQUIREMENTS

A. Local development
- Provide instructions to install prerequisites.
- Start the frontend, backend, and MongoDB locally.
- Provide a Docker Compose setup and verify all services communicate.
- Document ports and environment variables.

B. Docker
- Build separate frontend and backend images.
- Run containers and verify the website and API.
- Explain image tags, ports, networks, and volumes.
- Include .dockerignore files.

C. Jenkins CI/CD
Create a Jenkinsfile with stages:
1. Checkout from GitHub.
2. Install dependencies.
3. Run tests and lint/build checks.
4. Build frontend and backend Docker images.
5. Authenticate securely to Docker Hub using Jenkins credentials.
6. Push uniquely tagged images to Docker Hub.
7. Deploy the new image versions to Kubernetes.
8. Verify rollout status.

Explain how to configure Jenkins, install required plugins, add credentials, configure the GitHub webhook, and provide Jenkins access to Docker and Kubernetes. Do not expose credentials in logs. If Jenkins runs in a container, explain the safe and practical way it can access the Docker daemon and Kubernetes config for this local educational setup.

D. Kubernetes with Minikube
Create and explain manifests for:
- frontend Deployment and Service
- backend Deployment and Service
- MongoDB StatefulSet or suitable Deployment, Service, and PersistentVolumeClaim
- ConfigMaps for non-secret configuration
- Secrets for sensitive configuration
- Ingress if appropriate, otherwise use Minikube service access

Use labels, selectors, probes, resource requests/limits, and persistent database storage. Explain how to start Minikube, apply manifests, inspect pods, view logs, access the site, update deployments, and roll back.

E. Monitoring
- Expose an Express /metrics endpoint using prom-client.
- Configure Prometheus to scrape backend metrics and, where appropriate, Kubernetes/node/container metrics.
- Deploy Prometheus and Grafana in Kubernetes, preferably with Helm if that makes setup clearer.
- Provide a Grafana dashboard plan for request rate, error rate, response latency, CPU, memory, and pod health.
- Explain how to access Grafana and configure its Prometheus data source.
- Provide a simple load-generation test and show how to confirm metrics change.
- Explain what the metrics mean and what a healthy system looks like.

F. Failure and recovery demonstrations
Document how to:
- delete a backend pod and observe Kubernetes recreate it;
- introduce a controlled failing test and confirm Jenkins blocks deployment;
- deploy a new application version;
- check rollout status and roll back if necessary;
- generate requests and observe Grafana metrics.

REPOSITORY STRUCTURE
Create a sensible structure similar to:

MangaVerse/
  frontend/
  backend/
  docker/
  kubernetes/
  monitoring/
  docs/
  Jenkinsfile
  docker-compose.yml
  .gitignore
  .env.example
  README.md
  COMMAND_LOG.md
  PROJECT_STATUS.md

You may improve this structure, but explain why.

DELIVERY EXPECTATIONS
At completion, provide:
1. Working source code.
2. Dockerfiles and Docker Compose configuration.
3. Jenkinsfile and Jenkins setup guide.
4. Docker Hub image publishing instructions.
5. Kubernetes manifests and deployment guide.
6. Prometheus configuration and Grafana dashboard/setup guide.
7. README.md, COMMAND_LOG.md, and PROJECT_STATUS.md.
8. Architecture diagram (Mermaid is acceptable).
9. Test results and a final end-to-end verification checklist.
10. A short explanation I can use to present the project in a college viva.

START NOW
First, inspect the environment and ask me which operating system I use, whether Git, Node.js, Docker, Java, Jenkins, kubectl, and Minikube are already installed, and whether I have a GitHub and Docker Hub account. Ask only for information needed for the next step.

Then:
- propose the final architecture and repository structure;
- list prerequisites with version-check commands;
- create the initial project skeleton and tracking files;
- implement the application in phases;
- proceed to Docker, Jenkins, Kubernetes, and monitoring in that order.

Do not jump ahead. Give me the first small set of setup commands only, explain each one, and wait for my results.
```

------------------------------------------------------------------------

# Part B --- Project command tracker

## B1. Status key

-   `NOT STARTED` --- not attempted yet
-   `RUNNING` --- currently being executed
-   `DONE` --- verified successfully
-   `BLOCKED` --- failed or waiting on a prerequisite

## B2. Environment details

Fill these in before starting.

  Item                           Your value
  ------------------------------ ------------
  Operating system and version   
  Project folder path            
  GitHub repository URL          
  Docker Hub username            
  Node.js version                
  npm version                    
  Java version (for Jenkins)     
  Docker version                 
  kubectl version                
  Minikube version               
  Jenkins URL / access method    
  Kubernetes context             

Do not write passwords, access tokens, or secret values in this file.

## B3. Phase checklist

  ---------------------------------------------------------------------------------------------
  ID             Phase / task                      Status         Date completed Notes
  -------------- --------------------------------- -------------- -------------- --------------
  P0-01          Confirm OS and hardware resources NOT STARTED                   

  P0-02          Check Git, Node.js, npm, Java,    NOT STARTED                   
                 Docker                                                          

  P0-03          Install missing prerequisites     NOT STARTED                   

  P0-04          Create GitHub repository          NOT STARTED                   

  P1-01          Create frontend React/Vite app    NOT STARTED                   

  P1-02          Create Express backend            NOT STARTED                   

  P1-03          Connect MongoDB                   NOT STARTED                   

  P1-04          Build manga home, browse,         NOT STARTED                   
                 details, reader pages                                           

  P1-05          Add seed data and API tests       NOT STARTED                   

  P1-06          Verify app locally                NOT STARTED                   

  P2-01          Add frontend and backend          NOT STARTED                   
                 Dockerfiles                                                     

  P2-02          Add .dockerignore files           NOT STARTED                   

  P2-03          Add Docker Compose                NOT STARTED                   

  P2-04          Build and run containers          NOT STARTED                   

  P2-05          Verify                            NOT STARTED                   
                 frontend-to-backend-to-database                                 
                 flow                                                            

  P3-01          Set up Jenkins                    NOT STARTED                   

  P3-02          Configure Jenkins credentials     NOT STARTED                   
                 securely                                                        

  P3-03          Create and test Jenkinsfile       NOT STARTED                   

  P3-04          Configure GitHub webhook          NOT STARTED                   

  P3-05          Push versioned images to Docker   NOT STARTED                   
                 Hub                                                             

  P4-01          Install and start Minikube        NOT STARTED                   

  P4-02          Create Kubernetes configuration   NOT STARTED                   
                 and secrets                                                     

  P4-03          Deploy MongoDB with persistent    NOT STARTED                   
                 storage                                                         

  P4-04          Deploy backend and frontend       NOT STARTED                   

  P4-05          Configure Services and            NOT STARTED                   
                 application access                                              

  P4-06          Verify probes, replicas, and      NOT STARTED                   
                 rollout                                                         

  P5-01          Add backend Prometheus metrics    NOT STARTED                   

  P5-02          Deploy Prometheus                 NOT STARTED                   

  P5-03          Deploy Grafana                    NOT STARTED                   

  P5-04          Configure dashboards and alerts   NOT STARTED                   

  P5-05          Generate test traffic and verify  NOT STARTED                   
                 metrics                                                         

  P6-01          Test pod self-healing             NOT STARTED                   

  P6-02          Test failed CI pipeline           NOT STARTED                   

  P6-03          Test deployment update and        NOT STARTED                   
                 rollback                                                        

  P6-04          Complete README and architecture  NOT STARTED                   
                 diagram                                                         

  P6-05          Capture screenshots and prepare   NOT STARTED                   
                 viva                                                            
  ---------------------------------------------------------------------------------------------

## B4. Command execution log

Record every command before or immediately after running it. Keep
secrets out of command history and this file.

  ----------------------------------------------------------------------------------------------------
  Command   Phase    Command                      Run from   Purpose    Expected    Status    Actual
  ID                                                                    result                result /
                                                                                              error
  --------- -------- ---------------------------- ---------- ---------- ----------- --------- --------
  CMD-001   P0       `git --version`              Any        Check Git  Git version NOT       
                                                  terminal              displayed   STARTED   

  CMD-002   P0       `node --version`             Any        Check      Node        NOT       
                                                  terminal   Node.js    version     STARTED   
                                                                        displayed             

  CMD-003   P0       `npm --version`              Any        Check npm  npm version NOT       
                                                  terminal              displayed   STARTED   

  CMD-004   P0       `docker --version`           Any        Check      Docker      NOT       
                                                  terminal   Docker CLI version     STARTED   
                                                                        displayed             

  CMD-005   P0       `docker compose version`     Any        Check      Compose     NOT       
                                                  terminal   Compose    version     STARTED   
                                                                        displayed             

  CMD-006   P0       `java -version`              Any        Check Java Supported   NOT       
                                                  terminal   for        Java        STARTED   
                                                             Jenkins    version               
                                                                        displayed             

  CMD-007   P0       `kubectl version --client`   Any        Check      Client      NOT       
                                                  terminal   kubectl    version     STARTED   
                                                                        displayed             

  CMD-008   P0       `minikube version`           Any        Check      Minikube    NOT       
                                                  terminal   Minikube   version     STARTED   
                                                                        displayed             
  ----------------------------------------------------------------------------------------------------

Add a new row for every additional command the agent asks you to run. Do
not assume the sample commands above are sufficient for your OS or
chosen installation method.

## B5. Troubleshooting log

  -----------------------------------------------------------------------
  Date        Command ID  Error       Likely      Fix         Resolved?
              / phase     message     cause       attempted   
  ----------- ----------- ----------- ----------- ----------- -----------
                                                              

  -----------------------------------------------------------------------

## B6. Deployment record

  ------------------------------------------------------------------------
  Build /     Frontend    Backend     Kubernetes   Website     Notes
  commit      image tag   image tag   rollout      verified?   
  ----------- ----------- ----------- ------------ ----------- -----------
                                                               

  ------------------------------------------------------------------------

## B7. Final acceptance checklist

-   [ ] MangaVerse homepage loads.
-   [ ] Search and genre filtering work.
-   [ ] Manga details and chapter list load from the backend.
-   [ ] Reader displays chapter pages.
-   [ ] MongoDB data persists after pod recreation.
-   [ ] Frontend and backend Docker images build successfully.
-   [ ] Docker Compose starts the local stack.
-   [ ] Jenkins pipeline runs tests and builds images.
-   [ ] Jenkins pushes versioned images to Docker Hub.
-   [ ] Kubernetes runs frontend, backend, and database workloads.
-   [ ] Kubernetes recreates a deleted application pod.
-   [ ] Jenkins deploys a new application version.
-   [ ] Prometheus scrapes application metrics.
-   [ ] Grafana displays live metrics.
-   [ ] Deployment rollback has been tested.
-   [ ] README, architecture diagram, and viva notes are complete.

------------------------------------------------------------------------

# Part C --- How to use this document

1.  Create a folder named `MangaVerse`.
2.  Save this document as `MangaVerse_Project_Brief_and_Tracker.md` in
    that folder.
3.  Give **Part A** to your coding agent.
4.  Ask the agent to create `COMMAND_LOG.md` and `PROJECT_STATUS.md` in
    the repository and keep them updated throughout development.
5.  Work through one phase at a time. Run the commands in your own
    terminal and paste errors or output back to the agent.
6.  Commit working milestones to Git so you can recover if a later
    change breaks something.

**Important:** The command examples are initial environment checks, not
a complete installation script. Installation and deployment commands
depend on your OS, available resources, and the versions selected by
your agent.

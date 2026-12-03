# MangaVerse Jenkins: ready to use with no setup wizard.
# Adds the tools the Jenkinsfile calls (Node.js, Docker CLI, kubectl), the
# plugins it needs, and configuration as code (casc.yaml) that creates the
# admin user and the "mangaverse" pipeline job automatically.
FROM jenkins/jenkins:lts-jdk21

USER root

RUN apt-get update \
 && apt-get install -y --no-install-recommends ca-certificates curl gnupg \
 # Node.js 22 (NodeSource)
 && curl -fsSL https://deb.nodesource.com/setup_22.x | bash - \
 && apt-get install -y --no-install-recommends nodejs \
 # Docker CLI only (the daemon is Docker Desktop's, via /var/run/docker.sock)
 && install -m 0755 -d /etc/apt/keyrings \
 && curl -fsSL https://download.docker.com/linux/debian/gpg -o /etc/apt/keyrings/docker.asc \
 && echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.asc] https://download.docker.com/linux/debian $(. /etc/os-release && echo $VERSION_CODENAME) stable" > /etc/apt/sources.list.d/docker.list \
 && apt-get update && apt-get install -y --no-install-recommends docker-ce-cli docker-buildx-plugin \
 # kubectl
 && KVER=$(curl -fsSL https://dl.k8s.io/release/stable.txt) \
 && curl -fsSLo /usr/local/bin/kubectl "https://dl.k8s.io/release/${KVER}/bin/linux/$(dpkg --print-architecture)/kubectl" \
 && chmod +x /usr/local/bin/kubectl \
 && rm -rf /var/lib/apt/lists/* \
 # The project folder is bind-mounted from Windows with a different owner;
 # tell git to trust it.
 && git config --system --add safe.directory '*'

# Plugins, including configuration-as-code and job-dsl.
COPY plugins.txt /usr/share/jenkins/ref/plugins.txt
RUN jenkins-plugin-cli --plugin-file /usr/share/jenkins/ref/plugins.txt

COPY casc.yaml /usr/share/jenkins/ref/casc.yaml
COPY entrypoint.sh /usr/local/bin/mangaverse-entrypoint.sh
RUN sed -i 's/\r$//' /usr/local/bin/mangaverse-entrypoint.sh && chmod +x /usr/local/bin/mangaverse-entrypoint.sh

ENV CASC_JENKINS_CONFIG=/usr/share/jenkins/ref/casc.yaml \
    KUBECONFIG=/var/jenkins_home/.kube/config \
    # skip the setup wizard; allow building from the mounted local repository
    JAVA_OPTS="-Djenkins.install.runSetupWizard=false -Dhudson.plugins.git.GitSCM.ALLOW_LOCAL_CHECKOUT=true" \
    # keep npm and MongoDB test binaries in the persistent volume (faster builds)
    npm_config_cache=/var/jenkins_home/.npm \
    MONGOMS_DOWNLOAD_DIR=/var/jenkins_home/.cache/mongodb-binaries

ENTRYPOINT ["/usr/local/bin/mangaverse-entrypoint.sh"]

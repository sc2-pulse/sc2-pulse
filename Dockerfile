# Dependency stage
FROM maven:3.9.11-eclipse-temurin-17-noble AS dependency
WORKDIR /usr/local/src/sc2pulse

# Required by the node binary, missing in the base image
RUN apt-get update && \
    apt-get install -y --no-install-recommends libatomic1 && \
    rm -rf /var/lib/apt/lists/*

# Pull and cache maven dependencies
COPY pom.xml .
RUN mvn dependency:go-offline
RUN mvn -P prod dependency:go-offline

# Install node, pull and cache node dependencies
COPY package.json package-lock.json .
RUN mvn -P prod com.github.eirslett:frontend-maven-plugin:install-node-and-npm@install-node-npm
# postinstall generates API types from sources copied in the build stage
RUN npm_config_ignore_scripts=true mvn -P prod com.github.eirslett:frontend-maven-plugin:npm@npm-install

# Build stage
FROM dependency AS build
COPY src src
COPY version.properties vite.config.mts tsconfig.json tsconfig.node.json eslint.config.mjs .prettierrc.json .prettierignore .
RUN mvn -P prod clean package -DskipTests -Dfrontend.verify.skip=true -Drevision=$(cat version.properties | grep revision | cut -d'=' -f2)

# Run stage
FROM eclipse-temurin:17-jre-noble AS run
LABEL org.opencontainers.image.source="https://github.com/sc2-pulse/sc2-pulse"
LABEL org.opencontainers.image.title="SC2 Pulse"
LABEL org.opencontainers.image.description="The fastest and most reliable ranked ladder tracker for StarCraft2"
LABEL org.opencontainers.image.licenses="AGPL-3.0-or-later"
ENV WORK_DIR="/opt/sc2pulse"
WORKDIR ${WORK_DIR}
ENV JAVA_BASE_OPTIONS="-Djava.io.tmpdir=${WORK_DIR}/tmp \
   -Dsun.net.client.defaultConnectTimeout=30000 \
   -Dsun.net.client.defaultReadTimeout=30000"
ENV JAVA_TOOL_OPTIONS="${JAVA_BASE_OPTIONS}"
ENV USER_NAME=sc2pulse
RUN useradd --system --user-group ${USER_NAME} && \
    mkdir -p ${WORK_DIR}/tmp && \
    mkdir ${WORK_DIR}/tmp/.resourceCache && \
    ln -s ${WORK_DIR}/tmp/.resourceCache ${WORK_DIR}/.resourceCache && \
    chown -R ${USER_NAME}:${USER_NAME} ${WORK_DIR}/tmp && \
    chmod 700 ${WORK_DIR}/tmp
COPY --from=build --chown=${USER_NAME}:${USER_NAME} /usr/local/src/sc2pulse/target/sc2-webapp.jar /opt/sc2pulse/sc2pulse.jar
COPY containers/entrypoint.sh /entrypoint.sh
ENTRYPOINT ["/entrypoint.sh"]
CMD ["java", "-jar", "/opt/sc2pulse/sc2pulse.jar"]

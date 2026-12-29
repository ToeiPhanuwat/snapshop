# Build
FROM eclipse-temurin:25-jdk AS build
WORKDIR /app
COPY .mvn .mvn
COPY mvnw pom.xml ./
RUN chmod +x mvnw && ./mvnw -B -q dependency:go-offline
COPY src src
RUN ./mvnw -B -q -DskipTests package && cp target/backend-*.jar app.jar

# Run
FROM eclipse-temurin:25-jre
WORKDIR /app
RUN useradd --system --uid 1001 app  && mkdir -p /app/images /app/feed-cache  && chown app /app/images /app/feed-cache
COPY docker-entrypoint.sh ./
COPY --from=build /app/app.jar app.jar
EXPOSE 8080
ENTRYPOINT ["sh", "docker-entrypoint.sh"]

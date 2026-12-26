# The whole of EduTrack in one image: the API, which also serves the site, and the reminder worker.
FROM node:24-bookworm-slim AS base
WORKDIR /app
# Prisma's migration program needs it.
RUN apt-get update && apt-get install -y --no-install-recommends openssl \
  && rm -rf /var/lib/apt/lists/*
COPY package.json package-lock.json ./
COPY server/package.json server/
COPY client/package.json client/
COPY e2e/package.json e2e/
# Installing the server also generates its database client from these.
COPY server/prisma server/prisma
COPY server/prisma.config.ts server/

FROM base AS build
RUN npm ci
COPY . .
RUN npm run build

FROM base
ENV NODE_ENV=production
RUN npm ci --omit=dev --workspace=server && npm cache clean --force
COPY --from=build /app/server/dist server/dist
COPY --from=build /app/client/dist client/dist
ENV CLIENT_DIST=/app/client/dist
WORKDIR /app/server
USER node
EXPOSE 4000
CMD ["node", "dist/server.js"]

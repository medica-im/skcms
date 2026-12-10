# --- ÉTAPE 1 : Base commune ---
FROM node:24-slim AS base

ENV PNPM_HOME="/pnpm"
ENV PATH="$PNPM_HOME:$PATH"
ENV PROTOCOL_HEADER=x-forwarded-proto
ENV HOST_HEADER=x-forwarded-host
RUN corepack enable && npm install -g corepack@latest
WORKDIR /app
# Only what pnpm install reads, so the install layer is reused until a dependency
# changes. Copying the whole tree first made it differ for every site (each one
# builds from its own skvar) and for every edit, and reinstalled everything each time.
COPY package.json pnpm-lock.yaml .npmrc ./
COPY patches ./patches
RUN --mount=type=cache,id=pnpm,target=/pnpm/store \
    pnpm install --frozen-lockfile
COPY . .

# --- ÉTAPE 2 : Build de l'application ---
FROM base AS builder
ARG ENV_FILE=.env
# Read by svelte.config.js as kit.version.name, so the built app can tell it has
# been superseded. Declared here rather than only in the production stage below,
# where GIT_SHA and SUBMODULE_SHA become labels: this one has to exist while the
# build runs. ENV, not ARG alone, because the config reads process.env.
ARG APP_VERSION
ENV APP_VERSION=$APP_VERSION
RUN [ "${ENV_FILE}" = ".env" ] || [ "$(readlink -f ${ENV_FILE})" = "$(readlink -f .env)" ] || cp ${ENV_FILE} .env
RUN pnpm run -r build

# --- ÉTAPE 3 : Dépendances de production ---
# Installed here because the runtime image has neither a shell nor npm.
FROM node:24-slim AS prod-deps
ENV PNPM_HOME="/pnpm"
ENV PATH="$PNPM_HOME:$PATH"
ENV NODE_ENV=production
RUN corepack enable && npm install -g corepack@latest
WORKDIR /app
COPY --from=builder /app/package.json .
COPY --from=builder /app/pnpm-lock.yaml .
COPY --from=builder /app/patches ./patches
RUN --mount=type=cache,id=pnpm,target=/pnpm/store \
    pnpm install --prod --frozen-lockfile

# --- ÉTAPE 4 : Image de PRODUCTION ---
# Distroless: no shell, package manager or OS utilities to carry CVEs, and a
# non-root user. Its entrypoint is /nodejs/bin/node, which is not on PATH.
FROM gcr.io/distroless/nodejs24-debian13:nonroot AS production
ARG GIT_SHA
ARG SUBMODULE_SHA
LABEL git.sha=$GIT_SHA
LABEL git.submodule.sha=$SUBMODULE_SHA
ENV NODE_ENV=production
WORKDIR /app
COPY --from=prod-deps /app/package.json .
COPY --from=prod-deps /app/node_modules ./node_modules
COPY --from=builder /app/build .
CMD [ "index.js" ]

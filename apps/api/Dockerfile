# Сборка из корня репозитория: docker build -f apps/api/Dockerfile .
FROM node:26-bookworm-slim AS build
WORKDIR /repo
# openssl — чтобы Prisma при установке выбрала движок под libssl3 образа, а не openssl-1.1.x наугад.
RUN apt-get update && apt-get install -y --no-install-recommends openssl && rm -rf /var/lib/apt/lists/*
# В Node 25+ нет corepack — ставим зафиксированную версию pnpm напрямую.
RUN npm install -g pnpm@12.29.0
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY packages/shared/package.json packages/shared/
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
# Схема нужна уже при установке: postinstall генерирует Prisma Client. Только схема, без миграций.
COPY apps/api/prisma/schema.prisma apps/api/prisma/
COPY apps/api/prisma.config.ts apps/api/
# Кеш хранилища pnpm между сборками.
RUN --mount=type=cache,id=erp-pnpm-store,sharing=locked,target=/root/.local/share/pnpm/store \
  pnpm install --frozen-lockfile --filter "@erp/api..."
COPY tsconfig.base.json ./
COPY packages/shared packages/shared
COPY apps/api apps/api
RUN pnpm --filter @erp/shared build && pnpm --filter @erp/api build
# Отдельная папка только с прод-зависимостями api (и собранным @erp/shared).
RUN --mount=type=cache,id=erp-pnpm-store,sharing=locked,target=/root/.local/share/pnpm/store \
  pnpm --filter @erp/api deploy --prod --legacy /out

FROM node:26-bookworm-slim AS runtime
RUN apt-get update && apt-get install -y --no-install-recommends openssl && rm -rf /var/lib/apt/lists/*
ENV NODE_ENV=production
WORKDIR /app
COPY --from=build --chown=node:node /out ./
USER node
EXPOSE 3001
HEALTHCHECK --interval=10s --timeout=3s --start-period=10s --retries=3 \
  CMD ["node", "-e", "fetch('http://127.0.0.1:3001/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"]
CMD ["node", "dist/server.js"]

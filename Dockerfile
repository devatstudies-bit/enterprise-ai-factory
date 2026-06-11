FROM node:22-alpine AS base
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1

# ─── Dependencies ─────────────────────────────────────────────────────────────
FROM base AS deps
RUN apk add --no-cache libc6-compat
COPY package*.json ./
COPY prisma.config.ts ./
RUN npm ci

# ─── Builder ──────────────────────────────────────────────────────────────────
FROM base AS builder
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN DATABASE_URL="postgresql://placeholder:placeholder@localhost:5432/ai_factory" \
    npx prisma generate
RUN npm run build

# ─── Next.js runner ───────────────────────────────────────────────────────────
FROM base AS runner
ENV NODE_ENV=production PORT=3000

RUN addgroup --system --gid 1001 nodejs && \
    adduser  --system --uid 1001 nextjs

COPY --from=builder /app/public           ./public
COPY --from=builder /app/.next/standalone ./
COPY --from=builder /app/.next/static     ./.next/static
COPY --from=builder /app/src/generated    ./src/generated
COPY --from=builder /app/prisma.config.ts ./prisma.config.ts

USER nextjs
EXPOSE 3000
CMD ["node", "server.js"]

# ─── Worker ───────────────────────────────────────────────────────────────────
FROM base AS worker
ENV NODE_ENV=production

RUN addgroup --system --gid 1001 nodejs && \
    adduser  --system --uid 1001 workeruser

COPY --from=deps    /app/node_modules ./node_modules
COPY --from=builder /app/src          ./src
COPY --from=builder /app/src/generated ./src/generated
COPY tsconfig.json ./
COPY prisma.config.ts ./
RUN npm install -g tsx

USER workeruser
CMD ["tsx", "src/worker/index.ts"]

# ─────────────────────────────────────────────────────────────────────────────
# AIssistant — image Cloud Run.
#
# Étage 1 : build complet (deps dev incluses) → dist/ (front v3 + legacy +
#           serveur bundlé server.cjs).
# Étage 2 : runtime minimal — deps de prod uniquement + dist/.
#
# Le serveur écoute sur $PORT (injecté par Cloud Run) et sert tout :
# /v3/ (interface), /legacy (ancienne UI), /api/* (Gemini).
# ─────────────────────────────────────────────────────────────────────────────

FROM node:22-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .
RUN npm run build

FROM node:22-slim
WORKDIR /app
ENV NODE_ENV=production
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --no-audit --no-fund && npm cache clean --force
COPY --from=build /app/dist ./dist
EXPOSE 8080
CMD ["node", "dist/server.cjs"]

FROM node:22.22.2-bookworm-slim AS build
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci
COPY index.html tsconfig.json vite.config.mjs ./
COPY src ./src
COPY tests ./tests
COPY docs/screenshots ./docs/screenshots
RUN npm run build

FROM node:22.22.2-bookworm-slim
WORKDIR /app

ENV HOST=0.0.0.0 \
    PORT=3000 \
    DATA_FILE=/app/.runtime/data.json

COPY --from=build /app/dist ./dist
COPY package.json ./
COPY server ./server
COPY src/domain ./src/domain
COPY src/models ./src/models
COPY data/seed.json ./data/seed.json
RUN mkdir .runtime && chown node:node .runtime

USER node
EXPOSE 3000
CMD ["node", "server/index.mjs"]

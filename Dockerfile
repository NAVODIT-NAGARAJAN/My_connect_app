# MY CONNECT production image: builds the frontend, then runs the API.
# Runtime configuration (MongoDB URI, JWT secret, storage credentials, ...)
# is injected by the environment; nothing secret is baked into the image.

FROM node:20-alpine AS frontend-build
WORKDIR /build/frontend
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci
COPY frontend/ ./
RUN npm run build

FROM node:20-alpine AS runtime
ENV NODE_ENV=production
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force

COPY server.js app.js ./
COPY config ./config
COPY middleware ./middleware
COPY models ./models
COPY routes ./routes
COPY services ./services
COPY utils ./utils
COPY scripts/bootstrap.js ./scripts/bootstrap.js
COPY --from=frontend-build /build/frontend/dist ./frontend/dist

EXPOSE 3000
USER node
CMD ["node", "server.js"]

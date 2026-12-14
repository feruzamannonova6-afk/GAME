FROM node:26-alpine

RUN echo "os-refresh 2026-12-14" && apk upgrade --no-cache

WORKDIR /app
ENV NODE_ENV=production

COPY package.json package-lock.json* ./
RUN npm install --omit=dev --no-audit --no-fund

COPY . .

ENV PORT=3000
ENV DATA_DIR=/tmp/data
EXPOSE 3000
USER node
CMD ["node", "server.js"]

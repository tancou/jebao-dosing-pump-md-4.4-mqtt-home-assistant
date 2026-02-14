# Build stage
FROM node:25-alpine AS builder
WORKDIR /usr/app
COPY package*.json tsconfig.json ./
RUN npm ci
COPY src ./src
RUN npm run build

# Production stage
FROM node:25-alpine
WORKDIR /usr/app
COPY package*.json ./
RUN npm ci --omit=dev
COPY --from=builder /usr/app/dist ./dist
CMD ["node", "dist/index.js"]

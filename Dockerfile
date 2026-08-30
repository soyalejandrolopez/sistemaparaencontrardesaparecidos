# Build stage: solo las dependencias del servidor (sharp).
FROM node:20-slim AS deps
WORKDIR /app
COPY server/package.json server/package-lock.json* ./
RUN npm install --omit=dev

# Runtime: el build web de Expo ya está en dist/.
FROM node:20-slim AS runtime
ENV NODE_ENV=production
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY server ./server
COPY dist ./dist
ENV PORT=8080
EXPOSE 8080
CMD ["node", "server/server.js"]
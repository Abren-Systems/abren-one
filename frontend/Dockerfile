# ==============================================================================
# Abren One — Frontend Production Multi-Stage Dockerfile
# Node 22 + pnpm + Nginx Alpine
# ==============================================================================

# Stage 1: Build production bundle
FROM node:22-alpine AS builder

WORKDIR /app

# Enable corepack and install pnpm (pinned to match local dev + CI)
RUN corepack enable && corepack prepare pnpm@12.26.0 --activate

# Copy dependency manifests and workspace settings for layer caching
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml* ./

# Install dependencies (frozen lockfile)
RUN pnpm install --frozen-lockfile

# Copy application sources
COPY index.html tsconfig.json vite.config.ts ./
COPY src/ src/

# Run build
RUN pnpm run build

# ------------------------------------------------------------------------------
# Stage 2: Minimal Nginx runtime server
# ------------------------------------------------------------------------------
FROM nginx:1.27-alpine AS runner

# Remove default nginx html and configs
RUN rm -rf /usr/share/nginx/html/* /etc/nginx/conf.d/default.conf

# Copy custom nginx configuration
COPY nginx.conf /etc/nginx/nginx.conf

# Copy compiled frontend assets from builder stage
COPY --from=builder /app/dist /usr/share/nginx/html

EXPOSE 80

HEALTHCHECK --interval=15s --timeout=3s --start-period=5s --retries=3 \
    CMD wget -q --spider http://localhost:80/ || exit 1

CMD ["nginx", "-g", "daemon off;"]

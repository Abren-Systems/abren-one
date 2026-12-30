# ==============================================================================
# Abren One — Frontend Production Multi-Stage Dockerfile
# Node 26 + pnpm + Nginx Alpine
# ==============================================================================

# Stage 1: Build production bundle
FROM node:26-alpine AS builder

WORKDIR /app

# Install pnpm via its official standalone installer so the toolchain stays
# pnpm-native (no npm bootstrap). Node.js 25+ no longer bundles corepack.
ENV PNPM_HOME=/pnpm
ENV PATH=$PNPM_HOME/bin:$PATH
RUN wget -qO- https://get.pnpm.io/install.sh | env SHELL="$(command -v sh)" PNPM_VERSION=12.29.0 sh -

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

# Ensure non-root nginx user can write cache/logs while keeping static HTML read-only
RUN chown -R nginx:nginx /var/cache/nginx /var/log/nginx && \
    chmod -R a+rX /usr/share/nginx/html

USER nginx

EXPOSE 8080

# Probe 127.0.0.1, not localhost: busybox wget resolves localhost to ::1 while
# nginx listens on IPv4 only, which fails the check with "Connection refused".
HEALTHCHECK --interval=15s --timeout=3s --start-period=5s --retries=3 \
    CMD wget -q --spider http://127.0.0.1:8080/ || exit 1

CMD ["nginx", "-g", "daemon off;"]

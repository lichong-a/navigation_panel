# Install and compile once on the builder, without running pnpm under QEMU.
FROM --platform=$BUILDPLATFORM node:20-alpine AS deps
RUN corepack enable && corepack prepare pnpm@12.29.0 --activate
WORKDIR /app

COPY package.json pnpm-lock.yaml ./

# Include prebuilt musl dependencies for both Alpine runtime targets.
COPY <<EOF ./pnpm-workspace.yaml
supportedArchitectures:
  os: [linux]
  cpu: [x64, arm64]
  libc: [musl]
allowBuilds:
  sharp: false
  unrs-resolver: false
EOF
RUN pnpm install --frozen-lockfile

# Stage 2: Keep the frozen install and its pnpm policy together.
FROM deps AS builder
COPY . .

# Build the application
RUN pnpm build

# Stage 3: Production image
FROM node:20-alpine AS runner
WORKDIR /app

# Set to production
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1

# Create non-root user
RUN addgroup --system --gid 1001 nodejs && \
    adduser --system --uid 1001 nextjs

# Copy necessary files from builder
COPY --from=builder /app/public ./public
COPY --from=builder /app/.next/standalone ./
COPY --from=builder /app/.next/static ./.next/static

# Create data directory for persistence
RUN mkdir -p /app/data && chown -R nextjs:nodejs /app/data

# Switch to non-root user
USER nextjs

# Expose port
EXPOSE 3000

# Set port
ENV PORT=3000
ENV HOSTNAME="0.0.0.0"

# Health check
HEALTHCHECK --interval=30s --timeout=10s --start-period=5s --retries=3 \
    CMD wget --no-verbose --tries=1 --spider http://127.0.0.1:3000/ || exit 1

# Start the application
CMD ["node", "server.js"]

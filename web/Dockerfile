# syntax=docker/dockerfile:1
# One image for every app process: web, scheduler and workers differ only by command.

FROM node:24-slim AS base
ENV PNPM_HOME=/pnpm PATH=/pnpm:$PATH
RUN corepack enable && corepack prepare pnpm@12.29.0 --activate
WORKDIR /app

FROM base AS deps
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN --mount=type=cache,id=pnpm,target=/pnpm/store pnpm install --frozen-lockfile

FROM deps AS build
COPY . .
RUN node ace build

FROM base AS production
ENV NODE_ENV=production
COPY --from=build /app/build/package.json /app/build/pnpm-lock.yaml /app/pnpm-workspace.yaml ./
RUN --mount=type=cache,id=pnpm,target=/pnpm/store pnpm install --prod --frozen-lockfile
COPY --from=build /app/build ./
USER node
EXPOSE 3333
CMD ["node", "bin/server.js"]

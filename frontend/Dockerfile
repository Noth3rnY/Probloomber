FROM node:22-slim
WORKDIR /srv/frontend
RUN npm install -g pnpm@11.12.0
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile
COPY . .
ENV NEXT_TELEMETRY_DISABLED=1 API_URL=http://backend:8000
RUN pnpm build
CMD ["pnpm","start"]

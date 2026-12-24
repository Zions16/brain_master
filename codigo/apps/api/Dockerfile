# Build context: codigo/ (raiz do monorepo, para acessar packages/*)
# Railway: configure Root Directory = / e Dockerfile Path = apps/api/Dockerfile

FROM node:22-alpine
WORKDIR /app

# Manifests primeiro — camada de cache separada das fontes
COPY package.json package-lock.json turbo.json ./
COPY packages/shared/package.json  ./packages/shared/
COPY packages/validators/package.json ./packages/validators/
COPY packages/contracts/package.json ./packages/contracts/
COPY packages/permissoes/package.json ./packages/permissoes/
COPY apps/api/package.json ./apps/api/

# Instala todos os workspaces (cria symlinks @brain-master/*)
RUN npm install

# Copia fontes
COPY packages/shared/  ./packages/shared/
COPY packages/validators/ ./packages/validators/
COPY packages/contracts/ ./packages/contracts/
COPY packages/permissoes/ ./packages/permissoes/
COPY apps/api/src/ ./apps/api/src/

ENV NODE_ENV=production
WORKDIR /app/apps/api
EXPOSE 3333

# tsx resolve os imports TypeScript cross-package sem build step
CMD ["/app/node_modules/.bin/tsx", "src/server.ts"]

FROM docker.arvancloud.ir/node:22-bookworm-slim

WORKDIR /app

COPY package.json package-lock.json ./

ARG DOCKERFILE_NPM_MIRROR=https://registry.npmmirror.com

RUN npm config set registry ${DOCKERFILE_NPM_MIRROR} \
    && npm ci --no-audit --no-fund

COPY . .

# Vite exposes VITE_* values in the browser bundle at build time. Keep these
# explicit so Docker builds do not depend on an untracked host .env being
# copied into the build context. These values are public configuration only;
# never pass secrets through VITE_* variables.
ARG NODE_MAX_OLD_SPACE_SIZE=4096
ARG VITE_API_BASE
ARG VITE_API_ORIGIN
ARG VITE_DEPLOY_BASE
ARG VITE_APP_NAME
ARG VITE_APP_DESCRIPTION
ARG VITE_APP_URL
ARG VITE_APP_PREVIEW
ARG VITE_WASM_ASSET_BUILD_ID

ENV VITE_API_BASE=${VITE_API_BASE} \
    VITE_API_ORIGIN=${VITE_API_ORIGIN} \
    VITE_DEPLOY_BASE=${VITE_DEPLOY_BASE} \
    VITE_APP_NAME=${VITE_APP_NAME} \
    VITE_APP_DESCRIPTION=${VITE_APP_DESCRIPTION} \
    VITE_APP_URL=${VITE_APP_URL} \
    VITE_APP_PREVIEW=${VITE_APP_PREVIEW} \
    VITE_WASM_ASSET_BUILD_ID=${VITE_WASM_ASSET_BUILD_ID}

# Fail the image build early instead of baking https://undefined into API URLs.
RUN test -n "${VITE_API_BASE}" \
    && NODE_OPTIONS="--max-old-space-size=${NODE_MAX_OLD_SPACE_SIZE}" npm run build

EXPOSE 3000

CMD ["npm", "run", "start"]

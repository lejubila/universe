# Immagine per il server: compila l'app e la serve con nginx. Uso: vedi "Pubblicazione su VPS" nel README.
FROM node:22-alpine AS build
WORKDIR /app
ENV PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY index.html tsconfig.json vite.config.ts CHANGELOG.md ./
COPY public ./public
COPY src ./src
RUN npm run build

FROM nginx:alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
# Dietro un reverse proxy: comprime comunque le risposte e non mostra la versione di nginx
RUN printf 'gzip_proxied any;\nserver_tokens off;\n' > /etc/nginx/conf.d/00-proxy.conf && nginx -t
COPY --from=build /app/dist /usr/share/nginx/html
HEALTHCHECK --interval=60s --timeout=5s --start-period=10s CMD wget -q -O /dev/null http://127.0.0.1/ || exit 1

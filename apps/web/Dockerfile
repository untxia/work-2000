# Interface web : compilation avec Node, puis service par nginx (sans privilèges).
# Le contexte de construction est la RACINE du dépôt (l'interface importe brand/tokens.css) :
#   docker build -f apps/web/Dockerfile -t work2000-web .

FROM node:24-alpine AS build
WORKDIR /depot
COPY brand ./brand
COPY apps/web/package.json apps/web/package-lock.json ./apps/web/
RUN cd apps/web && npm ci
COPY apps/web ./apps/web
RUN cd apps/web && npm run build

FROM nginxinc/nginx-unprivileged:1.27-alpine
COPY apps/web/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /depot/apps/web/dist /usr/share/nginx/html
EXPOSE 8080

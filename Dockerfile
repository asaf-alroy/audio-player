FROM node:22-alpine AS deps

WORKDIR /app

COPY package.json package-lock.json ./

RUN npm ci --omit=dev

FROM nginx:1.29-alpine

WORKDIR /usr/share/nginx/html

RUN rm -rf ./*

COPY index.html ./
COPY styles.css ./
COPY script.js ./
COPY audio ./audio
COPY --from=deps /app/node_modules ./node_modules

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]

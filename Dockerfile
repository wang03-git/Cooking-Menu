FROM node:24-alpine
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --ignore-scripts
COPY cooperation.js restore.js studio.js pantry.js imports.js xhs.js accounts.js package.json menu.js kitchen.js prep.js server.js ./
COPY public ./public
COPY webp.js ./
RUN node webp.js
RUN mkdir /data && chown node:node /data
USER node
ENV HOST=0.0.0.0 PORT=3210 DATA_DIR=/data
EXPOSE 3210
CMD ["node","server.js"]

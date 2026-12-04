# ACSD - mailer container: OpenSEO invitation emails and site-alert emails +
# Asana tasks. Reads OpenSEO's database read-only (runtime volume at /data).
FROM node:22-alpine
WORKDIR /app
COPY package.json ./
RUN npm install --omit=dev --no-audit --no-fund
COPY mailer.mjs ./
ENV NODE_NO_WARNINGS=1
CMD ["node", "mailer.mjs"]

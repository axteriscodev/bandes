FROM node:22-slim

RUN apt-get update \
    && apt-get install -y --no-install-recommends ca-certificates \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY . .
RUN npm run build

ENV NODE_ENV=production
EXPOSE 8787

# Esegue il Worker in locale (workerd) servendo app e API sulla porta 8787.
# La chiave AI e' facoltativa: va passata come variabile OPENROUTER_API_KEY.
CMD ["npx", "vite", "preview", "--host", "0.0.0.0", "--port", "8787"]

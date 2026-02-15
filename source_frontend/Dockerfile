# Build stage
FROM node:20-slim AS build
WORKDIR /app
COPY package*.json ./
RUN npm install
COPY . .
# Build time environment variables (Vite requires VITE_ prefix)
ARG VITE_CLOUD_RUN_URL
ENV VITE_CLOUD_RUN_URL=$VITE_CLOUD_RUN_URL
RUN npm run build

# Production stage
FROM nginx:stable-alpine
COPY --from=build /app/dist /usr/share/nginx/html
COPY nginx.conf /etc/nginx/conf.d/default.conf
EXPOSE 8080
# Cloud Run sets the PORT env var, but Nginx is usually configured for a fixed port.
# We'll use 8080 as it's the Cloud Run default.
CMD ["nginx", "-g", "daemon off;"]

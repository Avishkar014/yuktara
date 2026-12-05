# Yuktara Frontend

The frontend is a React 19, TypeScript 6, and Vite 8 single-page
application.

## Local Development

```powershell
cd D:\tcsxploreproject\yuktara\frontend
npm install
npm run dev
```

The development server proxies `/api` to `http://127.0.0.1:4000` by default.
Set `VITE_API_PROXY_TARGET` only when the backend uses another local address.

## Production Build

```powershell
npm run build
```

The build command runs `tsc -b` and then `vite build`. The deployable static
assets are written to `frontend/dist`.

`VITE_API_BASE_URL` is embedded when the frontend is built:

- leave it unset, or set it to `/api`, when a same-origin HTTPS proxy routes
  `/api` to the NestJS backend;
- set it to the public HTTPS API origin for a cross-origin deployment.

The Axios client sends credentials so that the HTTP-only refresh cookie is
included. Cross-origin deployments must use HTTPS, set the backend's
`COOKIE_SECURE=true`, and configure exact HTTPS frontend origins in the
backend's `CORS_ORIGINS`.

The repository does not contain a production web-server, Docker, or hosting
configuration. The selected platform must serve `dist/` with SPA fallback to
`index.html`, terminate TLS, and provide the required `/api` routing.

## Verification

```powershell
npm test
npm run lint
npm run build
```

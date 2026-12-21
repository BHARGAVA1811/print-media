# Frontend Deployment Guide

> **Important Security Notice:** Deploying this build in default `VITE_API_MODE=mock` hosts a **frontend demonstration only** backed by per-browser `LocalStorage`/`IndexedDB`. Never represent a mock-mode static deployment as a live multi-user production ERP system. Production deployments must set `VITE_API_MODE=api`, connect to a secured ASP.NET Core Web API, and authenticate users server-side.

## 1. Local Commands

| Action | Command | PowerShell-Safe Alternative |
| :--- | :--- | :--- |
| Install Dependencies | `npm install` | `cmd /c "npm install"` |
| Development Server | `npm run dev` | `cmd /c "npm run dev"` |
| Static Lint Check | `npm run lint` | `cmd /c "npm run lint"` |
| Automated Tests | `npm test` | `cmd /c "npm test"` |
| Production Build | `npm run build` | `cmd /c "npm run build"` |
| Local Build Preview | `npm run preview` | `cmd /c "npm run preview"` |

- **Output Directory:** `dist/` (`index.html` + chunked JS/CSS assets under `dist/assets/`).

## 2. Environment Variables

Configure via `.env.local` (or hosting provider Environment Variables UI; never commit real credentials):

```dotenv
VITE_API_MODE=mock
VITE_API_BASE_URL=http://localhost:5000/api/v1
VITE_API_TIMEOUT=30000
VITE_APP_NAME=Billing Software for Print Media
VITE_ENABLE_API_LOGGING=false
```

For production API deployments, update:
- `VITE_API_MODE=api`
- `VITE_API_BASE_URL=https://api.youragencydomain.com/api/v1`

## 3. SPA Hosting Platforms

Because the application uses React Router (`BrowserRouter`), static hosts must rewrite unknown non-asset paths cleanly to `/index.html`:

### Vercel (`vercel.json` included)
- Build Command: `npm run build`
- Output Directory: `dist`
- Uses root `vercel.json` (`/(.*) -> /index.html`).

### Netlify (`netlify.toml` included)
- Build Command: `npm run build`
- Publish Directory: `dist`
- Uses root `netlify.toml` (`/* -> /index.html`, HTTP `200`).

### Microsoft IIS Static Hosting
Install the **IIS URL Rewrite Module** and place a `web.config` in the site root alongside the built `dist/` files:

```xml
<?xml version="1.0" encoding="utf-8"?>
<configuration>
  <system.webServer>
    <rewrite>
      <rules>
        <rule name="React SPA Fallback" stopProcessing="true">
          <match url=".*" />
          <conditions logicalGrouping="MatchAll">
            <add input="{REQUEST_FILENAME}" matchType="IsFile" negate="true" />
            <add input="{REQUEST_FILENAME}" matchType="IsDirectory" negate="true" />
          </conditions>
          <action type="Rewrite" url="/index.html" />
        </rule>
      </rules>
    </rewrite>
  </system.webServer>
</configuration>
```

## 4. ASP.NET Core CORS Requirements (When Connecting Backend)
- Allow the hosted frontend origin (`WithOrigins("https://erp.youragencydomain.com")`).
- Allow headers: `Authorization`, `Content-Type`, `X-Company-Id`, `X-Branch-Id`, `X-Financial-Year-Id`, `X-Correlation-Id`, `Idempotency-Key`, `If-Match`.
- Expose headers: `Content-Disposition`, `ETag`.
- Enable `AllowCredentials()` if refresh tokens use `HttpOnly` cookies.

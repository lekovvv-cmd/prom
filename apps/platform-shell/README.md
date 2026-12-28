# Platform shell

The shell owns platform navigation, authentication/session providers, module
registration, routing, and shared layout. Each product owns its UI under `apps/*/frontend`.

Install and run a frontend-only development server from the repository root:

```bash
npm ci
npm run dev --workspace=@prom/platform-shell
```

Run the production-like platform locally:

```powershell
.\dev.ps1 up
.\dev.ps1 test-e2e
```

```bash
./dev.sh up
./dev.sh test-e2e
```

Playwright targets `E2E_BASE_URL` when set and otherwise uses
`http://127.0.0.1:5173`. The full CI job starts `compose.yaml` through the development script before invoking the same `npm run test:e2e` command.

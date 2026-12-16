# Test Run Steps

Complete guide for running Playwright tests locally, with Self-Healing (Stage 2 & Stage 3), and inside Docker.

---

## 1. One-Time Local Setup

```powershell
# 1. Install dependencies
npm ci

# 2. Install Playwright Chromium browser
npx playwright install chromium

# 3. Create .env from template
Copy-Item .env.example .env
```

---

## 2. Running Tests Locally (PowerShell)

### By Suite / Tag (`package.json` scripts)

| Command | Suite |
| :--- | :--- |
| `npx playwright test` | All tests |
| `npm run test:web` | `@web` tests |
| `npm run test:sanity` | `@sanity` tests |
| `npm run test:regression` | `@regression` tests |
| `npm run test:master` | `@master` tests |
| `npm run test:e2e` | `@e2e` tests |
| `npm run test:datadriven` | `@datadriven` tests |
| `npm run test:api` | `@api` tests |
| `npm run test:master:headed` | `@master` tests in headed mode |
| `npm run test:sanity:debug` | Debug `@sanity` tests |

### Specific Files & PowerShell Tips

```powershell
# Run a single spec file
npx playwright test tests/web/stackshop-orders-e2e.spec.ts

# Run @web tests sequentially (recommended against live remote sites to avoid parallel timeouts)
npx playwright test --grep "@web" --workers=1
```

> **PowerShell tip:** Always wrap `@tag` in quotes (`"@web"`) when passing `--grep` directly to `npx playwright test`, because unquoted `@` has special meaning in PowerShell.

---

## 3. Running Stage 2 (Runtime Locator Healing)

Stage 2 (`fixtures/healing.ts`) catches `TimeoutError` on `heal.click()` / `heal.fill()`, captures `ariaSnapshot()`, resolves an unambiguous (`count() === 1`) replacement, and logs it to `test-results/healed-selectors.json`.

### Option A: With OpenRouter LLM (`nvidia/nemotron-3.5-super-vl:free`)
```powershell
$env:LLM_API_KEY="your-openrouter-key"
npx playwright test tests/web/stackshop-healing-demo.spec.ts
```

### Option B: Offline (No API Key — Built-in ARIA Scorer)
```powershell
Remove-Item Env:LLM_API_KEY -ErrorAction SilentlyContinue
npx playwright test tests/web/stackshop-healing-demo.spec.ts
```

### Inspect Healed Selectors
```powershell
Get-Content test-results\healed-selectors.json
```

---

## 4. Running Stage 3 (CI Auto-Heal `--dry-run`)

Stage 3 (`scripts/ci-heal.mjs`) reads `reports/results.json` and `error-context.md`, triages `APP_BUG` vs `TEST_DRIFT`, patches drifted `.spec.ts` files, and verifies by re-running the test.

```powershell
# 1. Run a failing test to generate reports/results.json and error-context.md
npx playwright test tests/web/<failing-test>.spec.ts

# 2. Run Stage 3 locally in dry-run mode (prints the PR summary without pushing)
$env:LLM_API_KEY="your-openrouter-key"
node scripts/ci-heal.mjs --dry-run
```

---

## 5. Running Tests Using Docker

Docker uses `mcr.microsoft.com/playwright:v1.66.0-noble` (`Dockerfile` + `docker-compose.yml`) so tests run identically across Windows, macOS, Linux, and CI.

### Step 1: Verify Docker Desktop is Running
```powershell
docker info
```
> If your target app or database runs on your host machine rather than a public URL, use `host.docker.internal` instead of `localhost` inside `.env`.

### Step 2: Build the Docker Image
```powershell
docker compose build
```

### Step 3: Run Test Suites in Docker
The `docker-entrypoint.sh` script maps suite names (`all`, `sanity`, `regression`, `web`, `api`, `master`, `e2e`, `datadriven`) and forwards extra Playwright CLI flags:

```powershell
# Run all tests (default)
docker compose run --rm playwright-tests

# Run a specific suite
docker compose run --rm playwright-tests web
docker compose run --rm playwright-tests sanity
docker compose run --rm playwright-tests regression
docker compose run --rm playwright-tests master
docker compose run --rm playwright-tests e2e
docker compose run --rm playwright-tests datadriven
docker compose run --rm playwright-tests api

# Run a specific spec file
docker compose run --rm playwright-tests all tests/web/stackshop-orders-e2e.spec.ts

# Forward extra Playwright flags
docker compose run --rm playwright-tests web --workers=2
```

### Step 4: Run Stage 2 Healing in Docker
Pass `LLM_API_KEY` via `.env` (already loaded by `env_file: .env` in `docker-compose.yml`) or `-e`:
```powershell
docker compose run --rm -e LLM_API_KEY="your-openrouter-key" playwright-tests all tests/web/stackshop-healing-demo.spec.ts
```

> **Notes:**
> - `--rm` removes the container automatically when the run finishes so Docker Desktop stays clean.
> - Because `.:/app` is bind-mounted, changes to tests, page objects, or `playwright.config.ts` take effect immediately without rebuilding. Rebuild (`docker compose build`) only after changing `package.json`, `package-lock.json`, or `Dockerfile`.

---

## 6. Viewing Reports & Failure Traces

All report folders (`reports/`, `custom-report/`, `allure-results/`, `test-results/`) are persisted locally for both local and Docker runs:

```powershell
# Playwright HTML Report
npx playwright show-report reports

# Custom HTML Report
Start-Process custom-report/report.html

# Allure Report
allure serve allure-results

# Find and open a failure trace (trace.zip)
Get-ChildItem -Path test-results -Recurse -Filter "trace.zip" | Select-Object -ExpandProperty FullName
npx playwright show-trace "<path-to-trace.zip>"
```

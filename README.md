# Playwright Self-Healing Testing Framework

A **Playwright + TypeScript** test automation framework built using AI-assisted / RAG-guided generation ([`playwright-mcp-context.md`](playwright-mcp-context.md) + structured prompt files in [`prompts/`](prompts/)), following the Page Object Model (POM), fixture-based dependency injection, data-driven testing, Dockerized execution, and multi-format reporting.

---

## How This Project Is Designed & Created

The framework separates **how** code is structured from **what** is tested:

1. **Framework Blueprint (`playwright-mcp-context.md`)** — Defines the architecture, naming conventions, POM patterns, fixture wiring, tag strategy (`@web`, `@api`, `@sanity`, `@regression`, `@master`, `@e2e`, `@datadriven`), and execution rules.
2. **Test Prompts (`prompts/`)** — Supplies application-specific requirements:
   - [`prompts/stackshop_web_test_prompts.md`](prompts/stackshop_web_test_prompts.md) — StackShop web test scenarios and flows.
   - [`prompts/utilitis_prompt.md`](prompts/utilitis_prompt.md) — Utility module specifications.
3. **Configuration (`playwright.config.ts`)** — Configures timeouts (`30000ms`), parallel execution, `CI`-aware retries (`2` in CI, `0` local), workers (`1` in CI), `setup` + `chromium` projects with shared `storageState` (`playwright/.auth/stackshop-user.json`), traces, screenshots, and videos on failure.

---

## Project Structure & Modules

```text
Playwright_Self_Healing/
├── api/
│   ├── endpoints/
│   │   └── routes.ts                        # Centralized API route definitions
│   └── schemas/
│       ├── cart_api_schema.json             # JSON schema for cart API validation (AJV)
│       ├── product_api_schema.json          # JSON schema for product API validation (AJV)
│       └── user_api_schema.json             # JSON schema for user API validation (AJV)
├── auth/
│   └── auth.setup.ts                        # Global setup project authenticating StackShop user
├── fixtures/
│   ├── healing.ts                           # Stage 2 runtime locator healing fixture
│   └── pageFixtures.ts                      # Custom Playwright fixtures injecting Page Objects & heal
├── pages/                                   # Page Object Model (POM) classes
│   ├── LoginPage.ts
│   ├── ProductsPage.ts
│   ├── ProductDetailPage.ts
│   ├── BasketPage.ts
│   ├── CheckoutPage.ts
│   ├── PaymentPage.ts
│   ├── ConfirmationPage.ts
│   └── OrdersPage.ts
├── prompts/                                 # AI/MCP test & utility generation prompts
│   ├── stackshop_web_test_prompts.md
│   └── utilitis_prompt.md
├── testdata/                                # External test data (JSON & Excel)
│   ├── stackshop_logindata.json
│   ├── stackshop_products.json
│   └── stackshop_test_cases.xlsx
├── tests/
│   └── web/                                 # StackShop Web & E2E test specs
│       ├── stackshop-auth.spec.ts
│       ├── stackshop-basket-checkout.spec.ts
│       ├── stackshop-catalog.spec.ts
│       ├── stackshop-coupon-checkout.spec.ts
│       ├── stackshop-healing-demo.spec.ts   # Stage 2 locator healing demo (@healing)
│       ├── stackshop-login-datadriven.spec.ts
│       ├── stackshop-orders-e2e.spec.ts
│       ├── stackshop-payment-order-flow.spec.ts
│       └── stackshop-products-e2e.spec.ts
├── scripts/
│   └── ci-heal.mjs                          # Stage 3 CI triage, auto-patch & PR script
├── utils/                                   # Shared utilities & custom reporter
│   ├── CustomReporter.ts                    # Generates custom-report/report.html
│   ├── DataReader.ts                        # Reads JSON, CSV, and Excel (xlsx) test data
│   ├── dataGenerator.ts                     # Dynamic test data generation (@faker-js/faker)
│   ├── dbClient.ts                          # MySQL database helper (mysql2)
│   └── helper.ts                            # Common reusable helper functions
├── docs/                                    # Detailed guides
│   ├── docker_setup_and_commands.md
│   ├── Framework-Step-By-Step.md
│   └── git_github.md
├── .github/workflows/playwright.yml         # GitHub Actions CI workflow
├── Jenkinsfile                              # Jenkins pipeline definition
├── Dockerfile                               # Container image (Playwright v1.66.0-noble)
├── docker-compose.yml                       # Compose service (playwright-rag-testing)
├── docker-entrypoint.sh                     # Maps suite names to npm scripts
├── .dockerignore
├── .env.example                             # Environment variable template
├── playwright.config.ts
├── tsconfig.json
└── package.json
```

### Key Dependencies (`package.json`)

- **Core:** `@playwright/test` (`1.66.0` locked), `@types/node`, `dotenv`
- **Validation & Accessibility:** `ajv` (JSON schema validation), `@axe-core/playwright` (a11y checks)
- **Test Data & Dates:** `@faker-js/faker`, `csv-parse`, `xlsx`, `luxon`
- **Database:** `mysql2`
- **Reporting:** `allure-playwright` + built-in Playwright reporters + `utils/CustomReporter.ts`

---

## Local Setup & Execution

### 1. Install Dependencies & Browsers

```powershell
npm ci
npx playwright install chromium
```

### 2. Configure Environment Variables

Copy `.env.example` to `.env` and fill in your environment values:

```powershell
Copy-Item .env.example .env
```

### 3. Run Tests Locally

| Command | Description |
| :--- | :--- |
| `npx playwright test` | Run all tests |
| `npm run test:sanity` | Run `@sanity` tests |
| `npm run test:regression` | Run `@regression` tests |
| `npm run test:web` | Run `@web` tests |
| `npm run test:api` | Run `@api` tests |
| `npm run test:master` | Run `@master` tests |
| `npm run test:e2e` | Run `@e2e` tests |
| `npm run test:datadriven` | Run `@datadriven` tests |
| `npm run test:master:headed` | Run `@master` tests in headed mode |
| `npm run test:sanity:debug` | Debug `@sanity` tests |

---

## Docker Setup & Running Docker Tests

Docker containerizes Playwright, Node.js, and Chromium (`mcr.microsoft.com/playwright:v1.66.0-noble`) so tests run identically across Windows, macOS, Linux, and CI.

### Docker Files

- **`Dockerfile`** — Uses `mcr.microsoft.com/playwright:v1.66.0-noble`, runs `npm ci`, copies source code, creates report directories, sets `CI=true` and `PLAYWRIGHT_BROWSERS_PATH=/ms-playwright`.
- **`docker-compose.yml`** — Builds/runs image `playwright-rag-testing` (`container_name: playwright-rag-tests`), loads `.env`, sets `CI="1"`, bind-mounts the workspace (`.:/app`), preserves `/app/node_modules`, and persists report directories back to the host.
- **`docker-entrypoint.sh`** — Accepts a suite name (`all`, `sanity`, `regression`, `web`, `api`, `master`, `e2e`, `datadriven`) and forwards any extra Playwright CLI flags.

### Step-by-Step Docker Commands

1. **Start Docker Desktop** (Windows/macOS) and verify the engine is running:
   ```powershell
   docker info
   ```
   > If your target web app or database runs on your host machine instead of a public URL, use `host.docker.internal` instead of `localhost` inside `.env`.

2. **Build the Docker image:**
   ```powershell
   docker compose build
   ```

3. **Run tests in Docker:**
   ```powershell
   # Run all tests (default)
   docker compose run --rm playwright-tests

   # Run a specific suite
   docker compose run --rm playwright-tests sanity
   docker compose run --rm playwright-tests regression
   docker compose run --rm playwright-tests web
   docker compose run --rm playwright-tests api
   docker compose run --rm playwright-tests e2e

   # Pass extra Playwright arguments
   docker compose run --rm playwright-tests web --workers=2
   ```

   > **Note on `--rm`:** Passing `--rm` removes the container automatically when the run finishes (so Docker Desktop's **Containers** list stays clean). Omit `--rm` if you want the exited container to remain visible in Docker Desktop for log inspection.

4. **Rebuild only when dependencies or `Dockerfile` change:**
   Because `.:/app` is bind-mounted, changes to tests, page objects, or `playwright.config.ts` take effect immediately without rebuilding. Rebuild only after editing `package.json`, `package-lock.json`, or `Dockerfile`.

For more Docker commands and troubleshooting, see [`docs/docker_setup_and_commands.md`](docs/docker_setup_and_commands.md).

---

## Reporting & Viewing Test Results

All report directories are bind-mounted in `docker-compose.yml`, so results from both local and Docker runs are available directly on your machine:

| Reporter | Output Location | How to Open |
| :--- | :--- | :--- |
| **Playwright HTML Report** | `reports/index.html` | `npx playwright show-report reports` |
| **Custom HTML Report** | `custom-report/report.html` | `Start-Process custom-report/report.html` (or open in browser) |
| **Allure Report** | `allure-results/` | `allure serve allure-results` |
| **Playwright JSON Report** | `reports/results.json` | Machine-readable report used by Stage 3 (`scripts/ci-heal.mjs`) |
| **Healed Selectors Report** | `test-results/healed-selectors.json` | `Get-Content test-results\healed-selectors.json` |
| **JUnit XML** | `reports/results.xml` | Consumed by CI systems (GitHub Actions / Jenkins) |
| **Failure Artifacts** | `test-results/` | Traces (`trace.zip`), screenshots, and videos on failure |

---

## Self-Healing Playwright (Stage 2 & Stage 3)

This framework includes two complementary self-healing layers:

### Stage 2: Runtime Locator Healing (`fixtures/healing.ts`)

Recovers drifted selectors at runtime during test execution without masking real bugs:

1. **Normal execution first (`4000ms` timeout):** `heal.click(selector, intent)` and `heal.fill(selector, value, intent)` try the original selector normally.
2. **`TimeoutError`-only guard:** Only `errors.TimeoutError` triggers healing; crashes, strict-mode violations, and `expect()` assertion failures re-throw immediately.
3. **ARIA context:** Captures `await page.locator('body').ariaSnapshot()` (compact semantic YAML instead of raw HTML).
4. **LLM + Offline Scorer:**
   - If `LLM_API_KEY` (or `OPENROUTER_API_KEY` / `GEMINI_API_KEY`) is set, queries **OpenRouter** (`sk-or-...` using `nvidia/nemotron-3.5-super-vl:free`, overridable via `OPENROUTER_MODEL`) or **Google Gemini** (`AIza...`).
   - Otherwise (or on API error), falls back to the built-in deterministic `ariaSnapshot()` scorer (`aria-scorer`).
5. **Unambiguous guardrail (`count() === 1`):** Rejects the replacement if it matches `0` or `> 1` elements.
6. **Audit log:** Writes every healed selector to `test-results/healed-selectors.json` so you can permanently update the source selector.

#### Run Stage 2 Locally
```powershell
# Optional: use OpenRouter (NVIDIA Nemotron) instead of the offline ARIA scorer
$env:LLM_API_KEY="your-openrouter-key"

# Run the Stage 2 healing demo
npx playwright test tests/web/stackshop-healing-demo.spec.ts

# Inspect the healed selectors report
Get-Content test-results\healed-selectors.json
```

---

### Stage 3: CI Auto-PR on Failure (`scripts/ci-heal.mjs` + `.github/workflows/playwright.yml`)

Automatically triages CI test failures, patches **test drift** in `.spec.ts` files, verifies the fix, and opens a PR for human review:

1. **Structured failure artifacts:** `playwright.config.ts` emits `reports/results.json`, `screenshot: 'only-on-failure'`, `trace: 'retain-on-failure'`, and `error-context.md`.
2. **Failure-only trigger:** `.github/workflows/playwright.yml` runs `node scripts/ci-heal.mjs` only when `if: failure() && steps.pw.outcome == 'failure'`.
3. **Triage (`APP_BUG` vs `TEST_DRIFT`):** Sends the failing test code, error stack, `error-context.md`, screenshot, and recent `git diff` to OpenRouter (`nvidia/nemotron-3.5-super-vl:free`) or Gemini (with an offline heuristic fallback):
   - **`APP_BUG`:** Skips patching and keeps CI red.
   - **`TEST_DRIFT`:** Generates a minimal patch to the `.spec.ts` file.
4. **Verify before PR:** Re-runs `npx playwright test "<file>"`; reverts the patch if it still fails.
5. **Production guardrails:**
   - **Blast-radius cap (`MAX_FILES_PER_RUN = 5`):** Skips healing if more than 5 files fail at once (likely an environment outage).
   - **Loop prevention:** Skips the job on branches starting with `auto-heal/`.
   - **Never auto-merges:** Pushes to `auto-heal/run-<id>` and opens a PR via `gh pr create` for human approval.

#### GitHub Actions Setup
1. Open your repository on **github.com** → **Settings** → **Secrets and variables** → **Actions**.
2. Click **New repository secret** and add:
   - **Name:** `LLM_API_KEY`
   - **Secret:** your OpenRouter (`sk-or-...`) or Google Gemini (`AIza...`) API key.

#### Test Stage 3 Locally (`--dry-run`)
```powershell
# 1. Run a failing test to generate reports/results.json and error-context.md
npx playwright test tests/web/<failing-test>.spec.ts

# 2. Run the CI healer in dry-run mode (patches, verifies green, prints PR summary)
$env:LLM_API_KEY="your-openrouter-key"
node scripts/ci-heal.mjs --dry-run
```

---

## CI/CD

- **GitHub Actions:** [`.github/workflows/playwright.yml`](.github/workflows/playwright.yml)
- **Jenkins:** [`Jenkinsfile`](Jenkinsfile)

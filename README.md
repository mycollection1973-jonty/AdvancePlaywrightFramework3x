# AdvancePlaywrightFramework3x

End-to-end test automation framework built on [Playwright Test](https://playwright.dev/) and TypeScript: a Page Object Model over the TTACart demo app, data-driven readers, Winston logging and a self-contained HTML reporter.

## Stack

| Area | Tool |
| --- | --- |
| Test runner | `@playwright/test` |
| Language | TypeScript 7 (`npx tsc --noEmit` for a typecheck) |
| Lint | `eslint` + `eslint-plugin-playwright` + `typescript-eslint` |
| Env config | `dotenv` |
| Test data | `exceljs`, `js-yaml`, `csv-parse`, `mysql2`, `@faker-js/faker` |
| API / JSON checks | `jsonpath-plus`, `ajv` + `ajv-formats` |
| Logging & reporting | `winston`, `allure-playwright`, custom HTML reporter |

## Getting started

```bash
npm install
npx playwright install     # downloads the browsers; chromium is the only project enabled
```

Create a `.env` in the project root (see [Environment variables](#environment-variables)), then run the suite:

```bash
npx playwright test
```

## Linting

`eslint.config.mjs` layers three presets: `@eslint/js` recommended, `typescript-eslint` recommended, and `eslint-plugin-playwright`'s `flat/recommended` scoped to `src/tests/**`. The Playwright rules are what a plain TypeScript lint cannot see:

| Rule | Why it matters here |
| --- | --- |
| `no-wait-for-timeout` | A hard sleep is the flakiest thing a spec can do; wait on the locator instead |
| `expect-expect` | A test that can never fail is worse than no test |
| `no-identical-title` | Duplicate titles make the custom report ambiguous and the flaky diff useless |
| `prefer-web-first-assertions` | `innerText()` + `toBe()` becomes `toHaveText()` |
| `no-useless-await` | `await page.locator(...)` is not a promise |
| `valid-title`, `valid-expect`, `no-standalone-expect` | Catch malformed `test`/`expect` calls before they silently pass |

`expect-expect` also accepts this framework's page-object assertions (`assertLoaded`, `assertOrderComplete`, `expectedErrorContains`, `waitForLoginButtonHidden`), since a spec's assertions usually live in the page objects. The one deliberate exception is `aiTests/e2e-checkout-failure.spec.ts`: it fails on purpose and has nothing to assert.

```bash
npm run lint        # eslint . — exits 0 (the broken demo below is excluded in the config)
npm run lint:fix    # same, applying the fixable rules
npm run lint:demo   # eslint.demo.config.mjs — reports the demo's 14 findings
```

### Exercising the lint

`src/tests/e2e/e2e-checkout-eslint-error.spec.ts` is deliberately broken: each block trips a different rule (`no-wait-for-timeout`, `prefer-web-first-assertions`, `no-useless-await`, `no-unused-locators`, `no-force-option`, `no-element-handle`, `prefer-to-have-length`, `no-page-pause`, `no-explicit-any`, `no-unused-vars`, `expect-expect`). `npm run lint:demo` shows all 14 findings; fixing them deletes the demo.

The ignore lives in `eslint.config.mjs`, so plain `eslint .` (and the CI lint step) stays green, and `eslint.demo.config.mjs` reuses that config's exported rule set without the ignore. The demo's tests also carry an "eslint demo" title, so a test run can skip them:

```powershell
npx playwright test --grep-invert "eslint demo"
```

TypeScript 7 is the native port and ships no compiler API, which `typescript-eslint` still needs. So `package.json` aliases `typescript` to `@typescript/typescript6` for the parser and keeps TypeScript 7 under `@typescript/native` for `npx tsc` — the [side-by-side setup](https://devblogs.microsoft.com/typescript/announcing-typescript-7-0/#running-side-by-side-with-typescript-6-0) the TypeScript team recommends.

## Project structure

```
src/
├── ai/           LLM gateways (`LLMGateway.ts`, `LLGateway.ts`), agent factory (`agents/`), prompts + schemas (`prompts/`)
├── api/          API clients (`BookingApi.ts` — the restful-booker booking client)
├── config/       `env.ts` (`envOr`, `requireEnv`, `assertEnv`), `credentials.ts`, per-environment URLs
├── fixtures/     custom Playwright fixtures (`test-base.ts`, `booker.fixture.ts`)
├── pages/        Page Object Model (BasePage + TTACart pages)
├── testdata/     test data (`logintestdata.json`, `booking.data.ts`, JSON schemas in `jsonschema/`)
├── tests/        spec files — `e2e/` UI flows, `apiTests/` the API levels, `aiTests/` agent demos, `tta-bank/`
└── utils/        locator wrapper, `ApiHelper`, logger, `visualSteps`, `DataGenerator`, data readers, CustomReporter
playwright.config.ts
tsconfig.json
.env                (gitignored)
```

## Architecture

**`BasePage`** — every page object extends it and inherits four things only: `page` (the Playwright handle), `el` (`UtilElementLocator` bound to the page), `log` (a `Logger` scoped to the subclass name) and `goto(relativePath)`. Subclasses declare their own `private readonly` locators; the base class deliberately builds none. Each page also exposes a `static readonly PATH` plus `open()` / `assertLoaded()`.

**`UtilElementLocator`** (`src/utils/UtilElementLocator.ts`) — one wrapper for the actions and assertions a suite repeats: `click`, `fill`, `type`/`pressSequentially`, `hover`, `getText`/`getAttr`/`getValue`, `count`, `isVisible`, `waitForVisible`/`waitForHidden`, `selectByText`/`selectByValue`/`selectByIndex`, and a `waitForPageLoad()`. Every target accepts a `Flex` — either a CSS/XPath string or an already-built `Locator` — and each action logs through the page's scoped logger with a 15s default timeout.

**`Logger`** (`src/utils/logger.ts`) — Winston, with a scoped child logger per page object so every line names its source:

```
2026-06-02 07:40:01 [info] [LoginPage] loginAs standard_user
```

Level comes from `LOG_LEVEL` (default `info`); output goes to the console and to `logs/combined.log`.

**Path alias** — pages and utils import the shared helpers as `@utils/...`, so `tsconfig.json` needs a matching `paths` mapping for both `tsc` and the Playwright runner to resolve them.

## Page objects

| Page | Covers |
| --- | --- |
| `LoginPage` | TTACart login form, credential errors |
| `InventoryPage` | Product list, sorting, add/remove from cart |
| `ItemDetailPage` | Single product view (`?id=...`) |
| `CartPage` | Cart contents, remove item, start checkout |
| `CheckoutStepOnePage` | Guest details form (`problem_user` quirk documented in the class) |
| `CheckoutStepTwoPage` | Order overview, subtotal/tax/total parsing, finish |
| `CheckoutCompletePage` | Order confirmation |

## Fixtures

There are two fixture files, one per suite.

**UI — `src/fixtures/test-base.ts`.** Specs import `test` from here rather than `@playwright/test`. It hands over every page object already built against the test's `page`, plus ready-made states so setup is not repeated in each spec:

| Fixture | What the test receives |
| --- | --- |
| `loginPage`, `inventoryPage`, `itemDetailPage`, `cartPage`, `checkoutStepOnePage`, `checkoutStepTwoPage`, `checkoutCompletePage` | The page object, constructed but not navigated |
| `validLogin` | `LoginPage`, already signed in as `standard_user` and the login button gone |
| `invalidLogin` | `{ loginPage, username }` for `locked_out_user`, with the error box visible |
| `loginWithInventory` | `InventoryPage`, signed in and loaded |
| `loginWithSelectedItem` | `{ inventoryPage, itemId }`, signed in with the first item already in the cart |

State fixtures run only when a test asks for one, and they compose: `loginWithSelectedItem` depends on `loginWithInventory`, which depends on `validLogin`. So requesting `validLogin` **is** the login step — there is no separate setup call in the spec.

Logins here read `src/testdata/logintestdata.json`; use `credentials` from `src/config/credentials.ts` when you want the `.env` values instead.

**API — `src/fixtures/booker.fixture.ts`.** The restful-booker specs import `test` from here instead:

| Fixture | What the test receives |
| --- | --- |
| `bookingApi` | A `BookingApi` bound to the test's `request` context |
| `bookerToken` | A freshly minted auth token |

`bookerToken` resolves once, before the test body runs, so it cannot notice a token that expires mid-test. That recovery lives in `BookingApi.sendAuthed()`: omit the token argument on a mutating call and it re-auths on a `403` and retries. Ask for `bookerToken` when you want the token value itself — to log it, pass it on, or assert on it.

## UI tests

`src/tests/` holds the browser specs outside the API and AI folders:

| Spec | Covers |
| --- | --- |
| `login.spec.ts` | Plain POM login — `LoginPage.open()` then `loginAs()` |
| `login2.spec.ts` | The same login as explicit `test.step`s with logging |
| `e2e/e2e-checkout.spec.ts` | Checkout on the page objects plus `DataGenerator` |
| `e2e/e2e_login-error-user.spec.ts` | Signs in as `error_user` and confirms the inventory loaded |
| `e2e/login/login-basic.spec.ts` | 12 atomic login cases — 5 valid sign-ins, 7 invalid ones, each with one assertion |
| `e2e/e2e-checkout_validFixture.spec.ts` | Checkout and the locked-out login, both driven by fixtures |
| `e2e/e2e-checkout.-with-visualStep.spec.ts` | Checkout where every step is a `visualStep` |
| `e2e/e2e-checkout_validFixture_PonyTail_Review.spec.ts` | Leaner rewrite of the fixture checkout |
| `e2e/e2e-checkout-eslint-error.spec.ts` | Deliberately broken lint demo — see [Exercising the lint](#exercising-the-lint) |
| `tta-bank/ttabank.spec.ts` | TTA Bank app — login, balance, a transfer and the resulting passbook row |

`ttabank.spec.ts` hard-codes its own URL rather than using `baseURL`, and ends on `page.pause()`, so it is meant for headed, interactive runs.

## API tests

`src/tests/apiTests/` holds the API specs. They drive endpoints with Playwright's built-in `request` fixture and call relative paths, so — exactly like the UI specs — they resolve against `use.baseURL`:

| Spec | Covers |
| --- | --- |
| `01_restfulbooker_raw/01_01_basic_ping.spec.ts` | `GET /ping` — is the server up |
| `01_restfulbooker_raw/01_02_post_operation.spec.ts` | `POST /booking` — create a booking |
| `01_restfulbooker_raw/01_03_newContext_api.spec.ts` | `request.newContext()` with its own `baseURL` and headers |
| `01_restfulbooker_raw/01_04_put_operation.spec.ts` | `POST /auth` → `POST /booking` → `PUT /booking/:id` |
| `01_restfulbooker_raw/01_05_Crud.spec.ts` | Token, create and update as one serial flow sharing state |
| `01_restfulbooker_raw/01_06_put_operation_negative_scenario.spec.ts` | Refused updates — no token, bad token, unknown id |
| `02_restfulbooker_apiHelper/02_01_create-booking.spec.ts` | Create a booking through `ApiHelper` |
| `02_restfulbooker_apiHelper/02_02_update-booking.spec.ts` | Update that booking, sending the token as a cookie header |
| `03_restfulbooker_fixture_e2e/03-01_booking-crud-e2e.spec.ts` | Full lifecycle — create, update, read back, delete |
| `03_restfulbooker_fixture_e2e/03-01_booking-crud-e2e_PonyTail_Review.spec.ts` | The same lifecycle, tightened up |
| `04_jsonpathplus/04_01_booking-crud-e2e.spec.ts` | The fixture lifecycle with fields read through `JSONPath` |
| `05_ajv_jsonschema_validator/05_01_booking-crud-e2e.spec.ts` | The same, with the response validated against `testdata/jsonschema/booking.schema.json` via Ajv |

### The three levels

The folders build on each other, which is the point of the numbering:

1. **Raw** — `01_restfulbooker_raw/` calls Playwright's `request` fixture directly, one endpoint per spec. Payloads and headers sit inline in each spec, and every spec repeats its own auth step.
2. **Helper** — `02_restfulbooker_apiHelper/` keeps the same shape but goes through `ApiHelper` (`src/utils/ApiHelper.ts`), which adds `get`/`post`/`put`/`patch`/`delete`, query-string building, `parseJsonResponse<T>()`, `isSuccess()`, and an optional retry loop.
3. **Fixture** — `03_restfulbooker_fixture_e2e/` imports `test` from `src/fixtures/booker.fixture.ts` and asks for `bookingApi`. `BookingApi` (`src/api/BookingApi.ts`) is the only place that knows the restful-booker URLs and the `Cookie: token=` header. It caches the auth token, and if a managed call comes back `403` it re-auths once and retries — pass an explicit token to opt out, which is how a negative test still asserts a 403.

One trap that applies at every level: the demo API answers **bad credentials with `200`** and `{"reason":"Bad credentials"}`, so a status check on its own is not an auth check. `BookingApi.auth()` looks for a token in the body for exactly that reason.

### Running them

These specs target restful-booker, so point `BASE_URL` at it for the run:

```powershell
$env:BASE_URL='https://restful-booker.herokuapp.com'
npx playwright test "src/tests/apiTests/01_restfulbooker_raw/01_04_put_operation.spec.ts"
```

The override is not optional. `resolveBaseURL()` returns `BASE_URL` before it ever looks at `TTA_ENV`, and `.env` always sets `BASE_URL` to the TTACart app — so setting `TTA_ENV=api` on its own changes nothing and the request goes to the wrong host, which answers `200` with an HTML page instead of the JSON you expect.

Because this folder sits under `testDir`, a bare `npx playwright test` collects these specs alongside the UI suite and runs them against the TTACart URL, where they fail. Pass a path to run one, or add a second project in `playwright.config.ts` with its own `baseURL` and a `testMatch` for `apiTests/`.

## AI agents

Three agents run today. Each one is **a prompt file plus an output schema**, executed by the same factory — no agent owns any plumbing of its own:

| Agent | Prompt + schema (`src/ai/prompts/`) | Runs when | Fills |
| --- | --- | --- | --- |
| **DataGen** | `checkoutCustomer.prompt.md` + `.schema.json` | a spec needs test data | the `ai-data` attachment → **AI Data** tab |
| **RCA** | `rca.prompt.md` + `rca.schema.json` | a test fails | **AI Verdict** tab |
| **Self-heal** | `selfheal.prompt.md` + `selfheal.schema.json` | a locator finds nothing | the `self-heal` attachment → **Self-Heal** tab |

All of them go through `src/ai/LLMGateway.ts`, so the provider is a configuration choice rather than an agent decision: `LLM_PROVIDER` names one, `<PROVIDER>_API_KEY` supplies the key, and `LLM_ALLOWED_PROVIDERS` is the company allowlist. Groq, OpenRouter, OpenAI, Anthropic and DeepSeek share only two wire formats, so the gateway is one registry plus two request builders — not five clients.

`src/ai/LLGateway.ts` is a second, smaller gateway (`askJson<T>(prompt, { provider, system })`) written as a single-call reference. Nothing imports it yet — the agents use `LLMGateway`. Its names differ: `AI_PROVIDER` rather than `LLM_PROVIDER`, and no allowlist, retry or base-URL override.

### Running the AI specs

`src/tests/aiTests/` holds the demos behind the reporter tabs. Each skips cleanly when no key is configured (`llm-gateway.spec.ts` also skips when neither a key nor `LLM_PROVIDER` is set):

| Spec | Shows |
| --- | --- |
| `llm-gateway.spec.ts` | `extractJson` fence/chatter handling, and generating + saving login data |
| `e2e-checkout_DataGenAI.spec.ts` | Checkout with customer details from the DataGen agent |
| `e2e-checkout_validFixture_DataGenAI.spec.ts` | The same on the `validLogin` fixture |
| `e2e-checkout-failure.spec.ts` | Fails on purpose, so the AI Verdict tab has something to fill |
| `e2e-checkout-flaky.spec.ts` | Flips between runs, for the Flaky tab |
| `e2e-checkout-selfheal.spec.ts` | A dead locator the self-heal agent recovers |

### How an agent is built

Two files and a one-line call:

```ts
// src/ai/agents/dataAgent.ts
export const checkoutCustomerAgent = createAgent<CheckoutCustomer>({
    prompt: 'checkoutCustomer.prompt.md',
    schema: 'checkoutCustomer.schema.json',
});

const customer = await checkoutCustomerAgent({ FIRST_INITIAL: 'A', LAST_INITIAL: 'B', STATE: 'Texas' });
```

`createAgent()` (`src/ai/agents/agentFactory.ts`) fills the prompt's `{{SLOTS}}`, asks the gateway for JSON, validates the reply against the schema with Ajv, and throws an error naming the field that did not match. Prompts are read on every call, so editing one takes effect on the next run without a restart.

The schemas are the contract, not decoration: a reply that drops `postalCode` or invents an extra key fails at the agent, before anything reaches a checkout form or a report tab.

The prompt carries slots for a reason — sending an identical prompt each time makes a model repeat itself. Vary something per call (initials, a state, a seed) and the output varies with it.

### Every agent has an offline fallback

The run says which path answered, so a populated tab is never mistaken for a working model:

| Agent | Fallback when the provider is unavailable |
| --- | --- |
| DataGen | `DataGenerator.checkoutCustomer()` — the AI Data card records `"source": "faker-fallback"` |
| RCA | the rule table in `rcaAgent.ts` — the console prints `using the rule table` |
| Self-heal | no candidates; the card shows `unavailableReason` instead of a suggestion |

That is deliberate. A missing key, an empty balance or a malformed reply degrades one feature instead of turning the suite red, and it never silently pretends the model answered.

### Exercising the agents without a key

`LLM_BASE_URL` (or the `baseUrl` constructor option) points every agent at a local mock, so prompt rendering, schema validation and the report wiring can all be tested with a twenty-line `node:http` server. Worked examples: `learnings/2026-11-16-ai-agent-factory-plan.md` and `learnings/2026-11-12-llm-gateway-multi-provider.md`.

The fourth agent in the plan — a flaky-summary agent — is not built yet. `analyzeFlaky()` still returns counts only, which is why the Flaky tab has no AI summary.

## Custom reporter

`playwright.config.ts` runs every suite through `src/utils/CustomReporter.ts`, so you get a live report that updates as tests finish plus a final one:

```bash
npx playwright test
# report: tta-report/report_<runId>.html   (tta-report/index.html redirects to the latest)
```

It copies screenshots, video and trace attachments next to the report and exposes these tabs:

- **Test Results** — per-test steps, logs, timings and artifacts, with priority/status filters.
- **AI Verdict** — root-cause verdict for each failure, from the RCA agent.
- **Flaky** — pass/fail flips between this build and the previous one (`src/ai/agents/flakyAnalyzer.ts`); snapshots live in `reports/runs/`.
- **AI Data / Self-Heal** — the DataGen and self-heal agents' output, carried on the `ai-data` / `self-heal` attachments.

### Pinning a screenshot to a step

Wrap a stage in `visualStep` (`src/utils/visualSteps.ts`) and the reporter hangs the screenshot on that step:

```ts
await visualStep(page, 'Open the cart', async () => {
    await cartPage.open();
});
```

A fourth argument passes Playwright's `mask` through to `page.screenshot()`. Use it when the page itself shows a value that should not end up in a shared report — the TTACart login page, for example, prints the shared password:

```ts
await visualStep(page, 'Login: sign in', async () => {
    await loginPage.loginAs('standard_user', credentials.password);
}, [loginPage.credentialsPanel()]);
```

Mask the panel element, not the inner text node. `[data-test="login-credentials"]` is only the username `<p>`; the password sits in the surrounding `.login-hint` box, which is what `LoginPage.credentialsPanel()` returns.

Three things to know:

- Nothing is attached unless `ATTACH_SCREENSHOTS=true` is set. The flag is read once when the module loads.
- The reporter matches an attachment named `step-<index>-<slug>` to the step at that zero-based index, and `visualStep` counts only its own calls. So **every** `test.step` in a spec has to be a `visualStep`; drop in a plain one and every later screenshot lands on the wrong step.
- Playwright's own `screenshot: 'on'` capture in `playwright.config.ts` is a separate image and is **not** masked. Masking only covers the `visualStep` attachments.

`shot()` in `src/utils/stepScreenshot.ts` is the manual version — it takes the index you pass it, for one-off captures outside a `visualStep`.

The AI tabs are fed by the agents described under [AI agents](#ai-agents). The verdict pass only runs when a provider is configured — `hasApiKey()` in `src/ai/config/providers.ts` asks the gateway, so any of the five keys counts — and it falls back to the rule table if the call fails. The Flaky tab is still a plain diff of two runs; no model is involved there.

## Data-driven testing utilities

| File | Reads |
| --- | --- |
| `src/utils/csvReader.ts` | CSV files (sync) |
| `src/utils/excelReader.ts` | `.xlsx` worksheets (async, `exceljs`) |
| `src/utils/yamlReader.ts` | YAML lists (sync, so tests can be generated per row) |
| `src/utils/dbReader.ts` | MySQL via `mysql2` (async, needs the `MYSQL_*` env vars) |
| `src/utils/generateExcel.ts` | Writes the shared `login-data.xlsx` fixture |
| `src/utils/DataGenerator.ts` | Faker-backed fakes — `checkoutCustomer()`, `credentials()`, `userProfile()` and friends |
| `src/testdata/booking.data.ts` | Booking payload builders — `buildBookingFromGenerator()`, `buildBooking()` |

## Environment variables

`.env` is gitignored — keep it local and never commit credentials. Read values through `envOr(key, fallback)` in `src/config/env.ts`, so a missing or blank variable falls back instead of arriving as `undefined`.

| Variable | Purpose |
| --- | --- |
| `TTA_ENV` | Framework environment label (`qa`, `stg`, `prod`, `dev`) |
| `BASE_URL` | Default app URL — wins over the per-environment values below |
| `QA_BASE_URL`, `STG_BASE_URL`, `PROD_BASE_URL`, `DEV_BASE_URL` | Per-environment URLs |
| `API_BASE_URL` | API under test — only reached when `BASE_URL` is unset (see [API tests](#api-tests)) |
| `LOG_LEVEL` | Logger verbosity (`info` by default) |
| `TEST_ENV` | Environment shown in the report (defaults to `UAT`) |
| `TEST_AUTHOR` | Author shown in the report (defaults to `TTA-QA`) |
| `USERNAME`, `PASSWORD` | Default credentials |
| `STANDARD_USER`, `TTA_SECRET` | Credentials used by `src/config/credentials.ts` (defaults `standard_user` / `tta_secret`) |
| `ATTACH_SCREENSHOTS` | `true` makes `visualStep` attach a screenshot per step |
| `BOOKER_USERNAME`, `BOOKER_PASSWORD` | Credentials for the restful-booker specs (defaults `admin` / `password123`) |
| `CHECKOUT_FIRST_NAME`, `CHECKOUT_LAST_NAME`, `CHECKOUT_POSTAL_CODE` | Optional overrides for `DataGenerator.checkoutCustomerFromEnv()` |
| `TTA_BANK_EMAIL` | Email shown by the TTA Bank spec (defaults `priya.tester@ttabank.in`) |
| `LLM_PROVIDER` | Which LLM the agents call (`groq`, `openrouter`, `openai`, `anthropic`, `deepseek`) |
| `LLM_ALLOWED_PROVIDERS` | Company allowlist for the agents; empty means all are allowed |
| `LLM_BASE_URL`, `LLM_TIMEOUT_MS`, `LLM_MAX_RETRIES` | Gateway override for the endpoint, per-request timeout and retry count |
| `GROQ_API_KEY`, `OPENROUTER_API_KEY`, `OPENAI_API_KEY`, `ANTHROPIC_API_KEY`, `DEEPSEEK_API_KEY` | Provider keys; the first one set is used when `LLM_PROVIDER` is unset |
| `GROQ_MODEL`, `OPENROUTER_MODEL`, `OPENAI_MODEL`, `ANTHROPIC_MODEL`, `DEEPSEEK_MODEL` | Override a provider's default model id |
| `OPENROUTER_APP_NAME`, `OPENROUTER_SITE_URL` | Optional attribution headers for OpenRouter |
| `AI_PROVIDER` | Only read by the standalone `LLGateway.ts` demo gateway |
| `MYSQL_HOST`, `MYSQL_PORT`, `MYSQL_USER`, `MYSQL_PASSWORD`, `MYSQL_DATABASE` | Only for `dbReader.ts` |

`src/config/env.ts` exposes three accessors: `envOr(key, fallback)` for optional values, `requireEnv(key)` which throws on a missing or blank key, and `assertEnv(...keys)` which reports every missing key in one error. Importing the module also runs `dotenv.config()` once, so code outside the Playwright config sees `.env` too; real shell/CI variables still win.

`playwright.config.ts` loads `.env` with `dotenv` at startup and sets `use.baseURL` from `resolveBaseURL()` — `BASE_URL` first, otherwise the per-environment URL for `TTA_ENV`. Page objects navigate with relative `PATH` values, so `baseURL` is what makes them reach TTACart. Runs are headed locally and headless in CI (`headless: !!process.env.CI`), with one worker and two retries on CI. The reporter chain is `line`, `allure-playwright`, then the custom reporter.

## Useful commands

```bash
npx playwright test                                    # custom reporter + allure
npx playwright test --project=chromium                 # single browser
npx playwright test src/tests/e2e/e2e_login-error-user.spec.ts --project=chromium   # one spec, report still written
npx playwright test --ui                               # interactive UI mode
npx playwright test --reporter=list                    # console only, writes no report
npx playwright test src/tests/apiTests                 # API specs (needs the BASE_URL override, see API tests)
npx playwright test src/tests/aiTests                  # AI agent demos (skips without a provider key)
npx playwright show-report                             # built-in HTML reporter (when enabled)
npx tsc --noEmit                                       # typecheck
```

> `--reporter` **replaces** the `reporter` array in `playwright.config.ts` rather than adding to it. Passing `--reporter=list` therefore skips `CustomReporter.ts`, and `tta-report/index.html` keeps pointing at the previous run — so a stale report can look like a fresh one. Drop the flag when you want the report. Check `tta-report/index.html` points at the timestamp of the run you just made before reading it.

> `npx playwright test --list` also triggers the custom reporter and writes an empty report plus a flaky snapshot — use `--reporter=list` when you only want to enumerate tests.

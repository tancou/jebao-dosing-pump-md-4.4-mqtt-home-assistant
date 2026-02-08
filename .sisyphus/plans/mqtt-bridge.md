# Jebao MD 4.4 MQTT Bridge for Home Assistant

## TL;DR

> **Quick Summary**: Build a complete TypeScript MQTT bridge that connects to a Jebao MD 4.4 dosing pump via the `jebao-dosing-pump-md-4.4` NPM library and exposes it as an auto-discoverable device in Home Assistant via MQTT Discovery protocol. Includes structured logging (pino), command serialization, graceful shutdown, unit tests, and Docker deployment.
>
> **Deliverables**:
> - Fully functional MQTT bridge (TypeScript, CommonJS)
> - 14 MQTT entities (9 switches, 4 sensors, 1 binary sensor)
> - Docker multi-stage build + docker-compose
> - Unit tests (node:test)
> - Biome linting/formatting
> - README documentation
>
> **Estimated Effort**: Medium
> **Parallel Execution**: YES — 3 waves
> **Critical Path**: Task 1 → Task 2 → Task 3 → Task 4 → Task 5 → Task 6 → Task 7 → Task 8 → Task 9

---

## Context

### Original Request
Build a complete MQTT bridge for a Jebao MD 4.4 dosing pump, following the comprehensive AGENTS.md specification already present in the repo. The bridge replaces an existing Express server with native Home Assistant integration via MQTT Discovery.

### Interview Summary
**Key Discussions**:
- **Tests**: Tests after implementation using Node.js built-in test runner (`node:test` + `node:assert`). No TDD.
- **Logging**: Structured JSON logging with pino (production: stdout JSON, dev: pino-pretty)
- **Command serialization**: YES — sendAction() calls must be serialized through a queue due to library coalescence gotcha (concurrent calls with same responseType share the same promise, second call never writes to socket)
- **Command queue during disconnection**: NO — commands ignored if pump disconnected, state resyncs on reconnect
- **Graceful shutdown**: YES — SIGTERM/SIGINT handler, publish 'offline', close pump + MQTT connections
- **Linter/Formatter**: Biome (all-in-one, replaces ESLint + Prettier)
- **Scope**: Full AGENTS.md checklist + tests + Biome quality tools

**Research Findings**:
- **Jebao library API** confirmed: JebaoDevice, JebaoActions, JebaoDiscovery. `sendAction()` returns `{ message: 'response received without error' }` — NOT the updated pump state. Must call `retrieveData()` after each command.
- **Express server patterns**: `connected → login() → retrieveData()` sequence, `autoReconnect: true`, no try/catch around sendAction (must improve).
- **MQTT Discovery 2024+**: `origin` object required, `device.name` mandatory, `has_entity_name: true` auto-prefixes entity names with device name. Traditional single-component discovery (14 separate messages) preferred over device discovery for simplicity.
- **Library gotcha**: `_sendAndRegisterForResponse` checks for existing promise with same responseType and returns it WITHOUT writing new data to socket. Serialization is ESSENTIAL, not optional.

### Metis Review
**Identified Gaps** (addressed):
- **sendAction → retrieveData chaining**: After each command, must enqueue a `retrieveData()` to get fresh state. Addressed in bridge design.
- **Error event inconsistent signatures**: Library emits `(Error)` or `(string, Buffer)`. Bridge error handler must use `(...args: unknown[])`.
- **Graceful shutdown promise rejection**: `device.destroy()` rejects pending promises. Must stop queue first, then destroy, wrapped in try/catch.
- **`has_entity_name: true`**: Must be set on all entities for proper HA naming convention.
- **Test framework**: Node.js built-in `node:test` recommended — zero dependencies, sufficient for this project's scope.
- **Polling interval**: Use `POLL_INTERVAL` to periodically call `retrieveData()` through the action queue, ensuring state freshness even if automatic pushes stop.

---

## Work Objectives

### Core Objective
Build a production-ready MQTT bridge that exposes a Jebao MD 4.4 dosing pump as a fully auto-discoverable device in Home Assistant, with reliable state synchronization, command handling, and proper availability management.

### Concrete Deliverables
- `package.json` with build/start/dev/test/lint scripts
- `tsconfig.json` for TypeScript strict + CommonJS
- `biome.json` for linting + formatting
- `src/types/jebao.d.ts` — type declarations for the CJS library
- `src/types/index.ts` — bridge-specific types (state, config, mappings)
- `src/config.ts` — environment variable parsing + validation
- `src/mqtt-discovery.ts` — pure functions generating 14 MQTT Discovery payloads
- `src/bridge.ts` — core orchestrator (JebaoDevice + MQTT lifecycle, state sync, command handling, action queue, graceful shutdown)
- `src/index.ts` — entry point (load config, instantiate bridge, start, signal handlers)
- `src/__tests__/config.test.ts` — config validation tests
- `src/__tests__/mqtt-discovery.test.ts` — discovery payload tests
- `src/__tests__/command-mapping.test.ts` — command mapping tests
- `Dockerfile` — multi-stage build (builder + production)
- `docker-compose.yml` — service definition
- `.env.example` — configuration template
- `.gitignore`, `.dockerignore` — standard ignores
- `README.md` — usage documentation

### Definition of Done
- [ ] `npx tsc --noEmit` exits with code 0
- [ ] `npx biome check src/` exits with code 0
- [ ] `npm test` exits with code 0, all tests green
- [ ] `npm run build` produces `dist/index.js`
- [ ] `docker build -t jebao-mqtt-test .` succeeds
- [ ] Running without env vars exits with code 1 and clear error message
- [ ] All 14 MQTT Discovery payloads include `origin`, `device`, `unique_id`, `availability`

### Must Have
- All 9 switches (master, pump1-4, pump1_cron-pump4_cron) functional
- All 4 sensors (pump1-4 repeatDay) publishing state
- Binary sensor (connected) reflecting TCP connection status
- MQTT LWT (Last Will Testament) for availability
- Home Assistant restart detection (`homeassistant/status`)
- Command serialization queue
- Graceful shutdown (SIGTERM/SIGINT)
- Structured logging with pino
- Unit tests for config, discovery payloads, command mapping
- Docker multi-stage build

### Must NOT Have (Guardrails)
- NO HTTP endpoints, Express, or any REST API
- NO schedule/cron editing (read-only sensors for repeatDay)
- NO calibration commands
- NO multi-pump support (one bridge = one pump)
- NO UDP discovery (`DEVICE_IP` is required env var)
- NO abbreviated MQTT Discovery keys (use full key names for readability)
- NO `pino-pretty` as production dependency (devDependency only)
- NO `@ts-ignore`, `as any`, or empty `catch {}` blocks
- NO `require()` in TypeScript files (use `import`)
- NO `null` usage (prefer `undefined`, unless API imposes `null`)
- NO command queue for disconnected state (commands ignored, state resyncs on reconnect)
- NO tests requiring real MQTT broker or real pump
- NO tests for the Jebao library itself

---

## Verification Strategy (MANDATORY)

> **UNIVERSAL RULE: ZERO HUMAN INTERVENTION**
>
> ALL tasks in this plan MUST be verifiable WITHOUT any human action.
> This is NOT conditional — it applies to EVERY task, regardless of test strategy.
>
> **FORBIDDEN** — acceptance criteria that require:
> - "User manually tests in Home Assistant"
> - "User visually confirms entities appear in HA"
> - "User interacts with the pump"
> - ANY step where a human must perform an action
>
> **ALL verification is executed by the agent** using tools (Bash, interactive_bash, etc.). No exceptions.

### Test Decision
- **Infrastructure exists**: NO (greenfield project)
- **Automated tests**: YES (tests after implementation)
- **Framework**: Node.js built-in `node:test` + `node:assert` via `tsx`
- **Test runner command**: `npx tsx --test src/__tests__/**/*.test.ts`

### Agent-Executed QA Scenarios (MANDATORY — ALL tasks)

> Every task MUST include Agent-Executed QA Scenarios as the PRIMARY verification method.
> These describe how the executing agent DIRECTLY verifies the deliverable.

**Verification Tool by Deliverable Type:**

| Type | Tool | How Agent Verifies |
|------|------|-------------------|
| TypeScript compilation | Bash | `npx tsc --noEmit` → exit code 0 |
| Biome linting | Bash | `npx biome check src/` → exit code 0 |
| Unit tests | Bash | `npx tsx --test src/__tests__/*.test.ts` → all pass |
| Docker build | Bash | `docker build -t test .` → exit code 0 |
| Config validation | Bash | Run without env vars → exit code 1 + error message |
| MQTT payloads | Unit tests | Assert structure, required fields, unique IDs |

---

## Execution Strategy

### Parallel Execution Waves

```
Wave 1 (Start Immediately):
├── Task 1: Project scaffolding (package.json, tsconfig, biome, gitignore, etc.)
└── (sequential from here — each task depends on previous)

Wave 2 (After Task 6 - all source code complete):
├── Task 7: Unit tests (can test all modules)
└── Task 8: Docker + deployment files

Wave 3 (After Wave 2):
└── Task 9: README documentation
```

### Dependency Matrix

| Task | Depends On | Blocks | Can Parallelize With |
|------|------------|--------|---------------------|
| 1 (Scaffolding) | None | 2, 3, 4, 5, 6 | None |
| 2 (Types) | 1 | 3, 4, 5, 6 | None |
| 3 (Config) | 2 | 5, 6 | None |
| 4 (MQTT Discovery) | 2 | 5, 6 | 3 (partially) |
| 5 (Bridge) | 2, 3, 4 | 6 | None |
| 6 (Entry Point) | 3, 5 | 7, 8 | None |
| 7 (Tests) | 3, 4, 5, 6 | 9 | 8 |
| 8 (Docker) | 6 | 9 | 7 |
| 9 (README) | 7, 8 | None | None |

### Agent Dispatch Summary

| Wave | Tasks | Recommended Agents |
|------|-------|-------------------|
| 1 | 1, 2, 3, 4, 5, 6 | task(category="unspecified-high", load_skills=[], run_in_background=false) — sequential chain |
| 2 | 7, 8 | Two parallel task(category="unspecified-low", ..., run_in_background=true) |
| 3 | 9 | task(category="writing", load_skills=[], run_in_background=false) |

---

## TODOs

- [x] 1. Project Scaffolding

  **What to do**:
  - Create `package.json` with:
    - name: `jebao-dosing-pump-md-4.4-mqtt-home-assistant`
    - version: `1.0.0`
    - scripts: `build` (`tsc`), `start` (`node dist/index.js`), `dev` (`tsx src/index.ts`), `test` (`tsx --test src/__tests__/**/*.test.ts`), `lint` (`biome check src/`), `lint:fix` (`biome check --write src/`)
    - dependencies: `jebao-dosing-pump-md-4.4` (^1.0.2), `mqtt` (^5.0.0), `pino` (^9.0.0)
    - devDependencies: `typescript` (^5.0.0), `@types/node` (^18.0.0), `@biomejs/biome` (^1.9.0), `tsx` (^4.0.0), `pino-pretty` (^13.0.0)
  - Create `tsconfig.json` exactly as specified in AGENTS.md section 7 (target ES2022, module commonjs, strict true, esModuleInterop true, outDir ./dist, rootDir ./src)
  - Create `biome.json` with:
    - indent: 2 spaces, line width: 100
    - Formatter: enabled, single quotes, semicolons always
    - Linter: enabled, recommended rules
    - Organize imports: enabled
  - Create `.gitignore`: node_modules/, dist/, .env, *.tsbuildinfo
  - Create `.dockerignore`: node_modules/, dist/, .env, .git/, *.md (except README.md — actually include all .md in dockerignore since README is not needed in container)
  - Create `.env.example` with all env vars from AGENTS.md section 6
  - Run `npm install` to generate package-lock.json and install dependencies

  **Must NOT do**:
  - Do NOT add any source files yet (those are in subsequent tasks)
  - Do NOT add ESLint or Prettier (we use Biome)
  - Do NOT use `"type": "module"` in package.json (CommonJS)

  **Recommended Agent Profile**:
  - **Category**: `quick`
    - Reason: Straightforward scaffolding with well-defined configs from AGENTS.md
  - **Skills**: []
    - No special skills needed for file creation
  - **Skills Evaluated but Omitted**:
    - `frontend-ui-ux`: No UI work
    - `git-master`: No git operations needed yet

  **Parallelization**:
  - **Can Run In Parallel**: NO
  - **Parallel Group**: Sequential (first task)
  - **Blocks**: Tasks 2, 3, 4, 5, 6
  - **Blocked By**: None

  **References**:

  **Pattern References**:
  - `AGENTS.md:330-351` — Exact tsconfig.json to use (target, module, lib, outDir, rootDir, strict flags)
  - `AGENTS.md:380-391` — Exact dependencies and devDependencies with version ranges
  - `AGENTS.md:298-308` — Environment variables table (for .env.example)

  **Documentation References**:
  - `AGENTS.md:355-376` — Project structure showing all expected files and directories
  - `AGENTS.md:646-653` — Setup checklist confirming required files

  **External References**:
  - Biome config: https://biomejs.dev/reference/configuration/ — Configuration reference

  **WHY Each Reference Matters**:
  - `AGENTS.md:330-351`: The tsconfig must match EXACTLY — CommonJS module system is critical for CJS library interop
  - `AGENTS.md:380-391`: Version ranges are pre-validated for compatibility between jebao library (CJS), mqtt.js (dual), and TypeScript
  - `AGENTS.md:298-308`: .env.example must list all 7 env vars with descriptions so users can configure properly

  **Acceptance Criteria**:

  - [ ] `package.json` exists with correct name, version, scripts, dependencies
  - [ ] `tsconfig.json` matches AGENTS.md spec exactly
  - [ ] `biome.json` exists with correct configuration
  - [ ] `.gitignore` includes node_modules/, dist/, .env
  - [ ] `.dockerignore` includes node_modules/, dist/, .env, .git/
  - [ ] `.env.example` lists all 7 env vars from AGENTS.md section 6
  - [ ] `npm install` completes without errors
  - [ ] `node_modules/jebao-dosing-pump-md-4.4/` exists after install
  - [ ] `node_modules/mqtt/` exists after install
  - [ ] `node_modules/pino/` exists after install

  **Agent-Executed QA Scenarios:**

  ```
  Scenario: npm install succeeds
    Tool: Bash
    Preconditions: package.json exists
    Steps:
      1. Run: npm install
      2. Assert: exit code 0
      3. Assert: node_modules/ directory exists
      4. Assert: node_modules/jebao-dosing-pump-md-4.4/index.js exists
      5. Assert: node_modules/mqtt/package.json exists
      6. Assert: node_modules/pino/package.json exists
      7. Assert: package-lock.json exists
    Expected Result: All dependencies installed
    Evidence: Terminal output captured

  Scenario: tsconfig.json is valid
    Tool: Bash
    Preconditions: tsconfig.json exists, npm install done
    Steps:
      1. Run: npx tsc --showConfig
      2. Assert: exit code 0
      3. Assert: output contains "module": "commonjs"
      4. Assert: output contains "strict": true
      5. Assert: output contains "outDir": "./dist"
    Expected Result: TypeScript config is valid and matches spec
    Evidence: tsc --showConfig output captured

  Scenario: biome.json is valid
    Tool: Bash
    Preconditions: biome.json exists, npm install done
    Steps:
      1. Run: npx biome --version
      2. Assert: exit code 0 (biome is installed)
    Expected Result: Biome is installed and config is parseable
    Evidence: Version output captured
  ```

  **Commit**: YES
  - Message: `chore(setup): scaffold project with package.json, tsconfig, biome, and dotfiles`
  - Files: `package.json`, `package-lock.json`, `tsconfig.json`, `biome.json`, `.gitignore`, `.dockerignore`, `.env.example`
  - Pre-commit: `npx tsc --showConfig` (validates tsconfig)

---

- [x] 2. Type Declarations

  **What to do**:
  - Create `src/types/jebao.d.ts` — type declarations for the `jebao-dosing-pump-md-4.4` CJS library:
    - `declare module 'jebao-dosing-pump-md-4.4'` with all types from AGENTS.md section 8
    - Interfaces: `JebaoDeviceOptions`, `PumpSchedule`, `PumpCronConfig`, `PumpState`, `JebaoPumpData`
    - Classes: `JebaoDevice extends EventEmitter` (constructor overloads, all public methods with correct return types), `JebaoDiscovery extends EventEmitter`
    - Const: `JebaoActions` as `Readonly<{ pump_enable: Buffer; ... }>` with all 18 action keys
    - **IMPORTANT**: `login()` returns `Promise<boolean>` (resolves true, throws Error on failure). `retrieveData()` returns `Promise<JebaoPumpData>`. `sendAction()` returns `Promise<{ message: string }>`.
  - Create `src/types/index.ts` — bridge-specific types:
    - `BridgeConfig` interface: all env-derived config (deviceIp, mqttBrokerUrl, mqttUsername?, mqttPassword?, deviceId, discoveryPrefix, pollInterval)
    - `CommandMapping` interface: `{ on: Buffer; off: Buffer }`
    - `COMMAND_MAP` type: `Record<string, CommandMapping>`
    - `SwitchEntityConfig`, `SensorEntityConfig`, `BinarySensorEntityConfig` interfaces for MQTT Discovery payloads
    - `MqttDeviceConfig` interface: identifiers, name, manufacturer, model, sw_version, configuration_url?
    - `MqttOriginConfig` interface: name, sw, url?
    - `MqttAvailabilityConfig` interface: topic, payload_available?, payload_not_available?
    - Re-export relevant types from jebao.d.ts for convenience (`JebaoPumpData`, `PumpState`)

  **Must NOT do**:
  - Do NOT use `as any` or `@ts-ignore` to make types work
  - Do NOT use `I` prefix on interfaces (per AGENTS.md convention)
  - Do NOT declare types that are only used internally in one file (those go in that file)

  **Recommended Agent Profile**:
  - **Category**: `quick`
    - Reason: Type declaration is straightforward with AGENTS.md providing exact signatures
  - **Skills**: []
  - **Skills Evaluated but Omitted**:
    - No skills needed for type definitions

  **Parallelization**:
  - **Can Run In Parallel**: NO
  - **Parallel Group**: Sequential (depends on Task 1)
  - **Blocks**: Tasks 3, 4, 5, 6
  - **Blocked By**: Task 1

  **References**:

  **Pattern References**:
  - `AGENTS.md:422-502` — Complete `jebao.d.ts` declaration to use as starting point (verify against library source)
  - `AGENTS.md:600-620` — `CommandMapping` and `COMMAND_MAP` type patterns for the bridge

  **API/Type References**:
  - `/home/coder/projects/jebao-pump/jebao-dosing-pump-md-4.4/lib/device.js` — JebaoDevice actual implementation to verify type accuracy (constructor lines ~70-100, methods throughout)
  - `/home/coder/projects/jebao-pump/jebao-dosing-pump-md-4.4/lib/actions.js` — All 18 JebaoActions keys (frozen object of Buffers)

  **Documentation References**:
  - `AGENTS.md:60-79` — Data structure returned by pump (`data` event payload shape)
  - `AGENTS.md:244-270` — Entity table defining all switches, sensors, binary sensors and their mappings

  **WHY Each Reference Matters**:
  - `AGENTS.md:422-502`: Provides the complete d.ts file but Metis identified a nuance: `login()` throws on failure, not just returns false. Verify against device.js lines 400-411.
  - `AGENTS.md:600-620`: The COMMAND_MAP pattern is the core mapping between MQTT topics and JebaoActions — types must support this exact structure.
  - `device.js`: The actual source is the ground truth for method signatures, especially constructor overloads and return types.

  **Acceptance Criteria**:

  - [ ] `src/types/jebao.d.ts` exists and declares the module
  - [ ] `src/types/index.ts` exists with bridge types
  - [ ] `npx tsc --noEmit` exits with code 0 (types are valid TypeScript)
  - [ ] All 18 JebaoActions keys are declared
  - [ ] JebaoDevice has both constructor overloads
  - [ ] BridgeConfig matches all 7 env vars from AGENTS.md

  **Agent-Executed QA Scenarios:**

  ```
  Scenario: Type declarations compile without errors
    Tool: Bash
    Preconditions: Task 1 complete, npm install done
    Steps:
      1. Run: npx tsc --noEmit
      2. Assert: exit code 0
      3. Assert: no error output
    Expected Result: TypeScript accepts all type declarations
    Evidence: Terminal output captured

  Scenario: Types are importable from a test file
    Tool: Bash
    Preconditions: src/types/ files exist
    Steps:
      1. Create a temporary file that imports from both type files
      2. Run: npx tsc --noEmit
      3. Assert: exit code 0
      4. Remove temporary file
    Expected Result: Types can be imported without errors
    Evidence: Terminal output captured
  ```

  **Commit**: YES
  - Message: `feat(types): add Jebao library type declarations and bridge types`
  - Files: `src/types/jebao.d.ts`, `src/types/index.ts`
  - Pre-commit: `npx tsc --noEmit`

---

- [x] 3. Configuration Module

  **What to do**:
  - Create `src/config.ts`:
    - Export a `loadConfig(): BridgeConfig` function
    - Read all env vars from `process.env`
    - Validate required vars: `DEVICE_IP` and `MQTT_BROKER_URL` must be present, throw clear error if missing
    - Validate `MQTT_BROKER_URL` starts with `mqtt://` or `mqtts://`
    - Apply defaults: `DEVICE_ID` → `'jebao_md44'`, `DISCOVERY_PREFIX` → `'homeassistant'`, `POLL_INTERVAL` → `30000`
    - Parse `POLL_INTERVAL` as integer, validate it's a positive number ≥ 5000
    - Return a frozen `BridgeConfig` object
    - Use pino logger to log loaded config (mask password if present)
    - Log level configuration: read `LOG_LEVEL` env var (default: `'info'`), valid values: `'debug'`, `'info'`, `'warn'`, `'error'`

  **Must NOT do**:
  - Do NOT use a config library (dotenv, convict, etc.) — env vars are read directly from `process.env`
  - Do NOT store secrets in the config object beyond what's needed (MQTT password is passed through, not logged)
  - Do NOT use `null` — use `undefined` for optional values

  **Recommended Agent Profile**:
  - **Category**: `quick`
    - Reason: Single file, clear requirements, straightforward validation logic
  - **Skills**: []
  - **Skills Evaluated but Omitted**:
    - No special skills needed

  **Parallelization**:
  - **Can Run In Parallel**: NO
  - **Parallel Group**: Sequential (depends on Task 2)
  - **Blocks**: Tasks 5, 6
  - **Blocked By**: Tasks 1, 2

  **References**:

  **Pattern References**:
  - `/home/coder/projects/jebao-pump/jebao-dosing-pump-md-4.4-express/server.js` — Express server validates `DEVICE_IP` presence and exits if missing (reference for validation pattern)

  **API/Type References**:
  - `src/types/index.ts:BridgeConfig` — The interface this function must return

  **Documentation References**:
  - `AGENTS.md:298-308` — Complete env var table with names, required flag, defaults, and descriptions

  **WHY Each Reference Matters**:
  - `server.js`: Shows the minimal validation pattern used in production (process.exit on missing DEVICE_IP). We improve on this with pino logging and clear error messages.
  - `AGENTS.md:298-308`: Definitive list of all 7 env vars — config.ts must handle each one exactly as specified.

  **Acceptance Criteria**:

  - [ ] `src/config.ts` exists and exports `loadConfig()`
  - [ ] `npx tsc --noEmit` exits with code 0
  - [ ] `npx biome check src/config.ts` exits with code 0
  - [ ] Missing `DEVICE_IP` throws error with clear message
  - [ ] Missing `MQTT_BROKER_URL` throws error with clear message
  - [ ] Invalid `MQTT_BROKER_URL` (not mqtt:// or mqtts://) throws error
  - [ ] Default values applied correctly when env vars absent
  - [ ] `POLL_INTERVAL` parsed as integer, minimum 5000ms enforced

  **Agent-Executed QA Scenarios:**

  ```
  Scenario: Config loads with all required env vars
    Tool: Bash
    Preconditions: src/config.ts exists, npm install done
    Steps:
      1. Run: DEVICE_IP=192.168.1.100 MQTT_BROKER_URL=mqtt://192.168.1.1:1883 npx tsx -e "const { loadConfig } = require('./src/config'); const c = loadConfig(); console.log(JSON.stringify(c));"
      2. Assert: exit code 0
      3. Assert: output contains "deviceIp":"192.168.1.100"
      4. Assert: output contains "mqttBrokerUrl":"mqtt://192.168.1.1:1883"
      5. Assert: output contains "deviceId":"jebao_md44" (default)
      6. Assert: output contains "discoveryPrefix":"homeassistant" (default)
      7. Assert: output contains "pollInterval":30000 (default)
    Expected Result: Config loaded with required values and defaults
    Evidence: JSON output captured

  Scenario: Config fails without DEVICE_IP
    Tool: Bash
    Preconditions: src/config.ts exists
    Steps:
      1. Run: MQTT_BROKER_URL=mqtt://test npx tsx -e "const { loadConfig } = require('./src/config'); loadConfig();" 2>&1
      2. Assert: exit code is non-zero
      3. Assert: output contains "DEVICE_IP"
    Expected Result: Clear error about missing DEVICE_IP
    Evidence: Error output captured

  Scenario: Config fails with invalid MQTT URL
    Tool: Bash
    Preconditions: src/config.ts exists
    Steps:
      1. Run: DEVICE_IP=1.2.3.4 MQTT_BROKER_URL=http://invalid npx tsx -e "const { loadConfig } = require('./src/config'); loadConfig();" 2>&1
      2. Assert: exit code is non-zero
      3. Assert: output contains "MQTT_BROKER_URL" or "mqtt://"
    Expected Result: Clear error about invalid MQTT broker URL
    Evidence: Error output captured
  ```

  **Commit**: YES
  - Message: `feat(config): add environment variable parsing and validation`
  - Files: `src/config.ts`
  - Pre-commit: `npx tsc --noEmit && npx biome check src/`

---

- [x] 4. MQTT Discovery Module

  **What to do**:
  - Create `src/mqtt-discovery.ts`:
    - Export pure functions that generate MQTT Discovery config payloads for all 14 entities
    - `buildDeviceConfig(config: BridgeConfig): MqttDeviceConfig` — shared device object
    - `buildOriginConfig(): MqttOriginConfig` — shared origin object (read version from package.json or hardcode it)
    - `buildSwitchDiscoveryPayload(entityId: string, name: string, config: BridgeConfig): SwitchEntityConfig` — generates config for one switch entity
    - `buildSensorDiscoveryPayload(entityId: string, name: string, config: BridgeConfig): SensorEntityConfig` — generates config for one sensor entity
    - `buildBinarySensorDiscoveryPayload(entityId: string, name: string, config: BridgeConfig): BinarySensorEntityConfig` — generates config for binary sensor
    - `getAllDiscoveryConfigs(config: BridgeConfig): Array<{ topic: string; payload: string }>` — returns all 14 discovery messages ready to publish
    - Each payload must include:
      - `name`, `unique_id`, `object_id`
      - `has_entity_name: true`
      - `device` with `identifiers`, `name` ("Jebao MD 4.4"), `manufacturer`, `model`, `sw_version`
      - `origin` with `name` ("jebao-mqtt-bridge"), `sw` (version), `url` (GitHub repo)
      - `availability` with `topic` pointing to `<base>/availability`, `payload_available: "online"`, `payload_not_available: "offline"`
    - Switch-specific: `command_topic`, `state_topic`, `payload_on: "ON"`, `payload_off: "OFF"`, `state_on: "ON"`, `state_off: "OFF"`, `optimistic: false`, `retain: true`
    - Sensor-specific: `state_topic`, `icon: "mdi:calendar-repeat"`
    - Binary sensor: `state_topic`, `payload_on: "ON"`, `payload_off: "OFF"`, `device_class: "connectivity"`
    - Discovery topics follow: `<discoveryPrefix>/<component>/<nodeId>/<objectId>/config`
    - Use full key names (NOT abbreviated)

  **Must NOT do**:
  - Do NOT use abbreviated MQTT Discovery keys (no `cmd_t`, `stat_t`, etc.)
  - Do NOT include any MQTT client logic (this module generates payloads only)
  - Do NOT hardcode device IP in identifiers — use `config.deviceId`

  **Recommended Agent Profile**:
  - **Category**: `unspecified-low`
    - Reason: Pure function generation, no complex logic, but many payloads to build correctly
  - **Skills**: []
  - **Skills Evaluated but Omitted**:
    - No special skills needed

  **Parallelization**:
  - **Can Run In Parallel**: YES (partially with Task 3, both depend on Task 2)
  - **Parallel Group**: Wave 1 (with Task 3)
  - **Blocks**: Tasks 5, 6
  - **Blocked By**: Tasks 1, 2

  **References**:

  **Pattern References**:
  - `AGENTS.md:216-223` — MQTT Discovery topic structure: `<discovery_prefix>/<component>/<node_id>/<object_id>/config`
  - `AGENTS.md:229-238` — Device object structure for entity grouping (identifiers, name, manufacturer, model, sw_version, configuration_url, suggested_area)

  **API/Type References**:
  - `src/types/index.ts` — `SwitchEntityConfig`, `SensorEntityConfig`, `BinarySensorEntityConfig`, `MqttDeviceConfig`, `MqttOriginConfig`
  - `AGENTS.md:244-270` — Complete entity tables: 9 switches, 4 sensors, 1 binary sensor with their object_ids and data sources

  **Documentation References**:
  - `AGENTS.md:273-283` — Topic structure showing all state/set/availability topics
  - `AGENTS.md:286-292` — Availability configuration (LWT, birth, retain, QoS)

  **External References**:
  - MQTT Discovery docs: https://www.home-assistant.io/integrations/mqtt/#mqtt-discovery — Official HA Discovery payload format
  - Metis research confirmed: `origin` object required in 2024+, `has_entity_name: true` for auto-prefixing

  **WHY Each Reference Matters**:
  - `AGENTS.md:244-270`: The definitive entity list — all 14 entities with their object_ids, corresponding JebaoActions, and data sources. This is the mapping the discovery module must implement.
  - `AGENTS.md:229-238`: The device object format ensures all entities are grouped under one device in the HA UI. Must use exact field names.
  - Metis research on `origin`: Without the origin object, discovery will fail on HA 2024+. This is a hard requirement.

  **Acceptance Criteria**:

  - [ ] `src/mqtt-discovery.ts` exists
  - [ ] `npx tsc --noEmit` exits with code 0
  - [ ] `npx biome check src/mqtt-discovery.ts` exits with code 0
  - [ ] `getAllDiscoveryConfigs()` returns exactly 14 items (9 switches + 4 sensors + 1 binary sensor)
  - [ ] Every discovery payload contains `origin` with `name`, `sw`
  - [ ] Every discovery payload contains `device` with `identifiers`, `name`
  - [ ] Every discovery payload has a unique `unique_id`
  - [ ] All switch payloads have `command_topic`, `state_topic`, `payload_on`, `payload_off`
  - [ ] All sensor payloads have `state_topic`
  - [ ] Binary sensor payload has `device_class: "connectivity"`
  - [ ] All payloads have `availability` with correct topic

  **Agent-Executed QA Scenarios:**

  ```
  Scenario: Generate all discovery configs and verify count
    Tool: Bash
    Preconditions: src/mqtt-discovery.ts exists, npm install done
    Steps:
      1. Run: npx tsx -e "const { getAllDiscoveryConfigs } = require('./src/mqtt-discovery'); const { loadConfig } = require('./src/config'); process.env.DEVICE_IP='192.168.1.100'; process.env.MQTT_BROKER_URL='mqtt://test'; const configs = getAllDiscoveryConfigs(loadConfig()); console.log('count:', configs.length); configs.forEach(c => console.log(c.topic));"
      2. Assert: exit code 0
      3. Assert: output contains "count: 14"
      4. Assert: output contains "homeassistant/switch/"
      5. Assert: output contains "homeassistant/sensor/"
      6. Assert: output contains "homeassistant/binary_sensor/"
    Expected Result: 14 discovery configs generated with correct topics
    Evidence: Terminal output captured

  Scenario: Verify switch discovery payload structure
    Tool: Bash
    Preconditions: src/mqtt-discovery.ts exists
    Steps:
      1. Run script that gets first switch config and parses payload JSON
      2. Assert: payload contains "command_topic" key
      3. Assert: payload contains "state_topic" key
      4. Assert: payload contains "origin" with "name" field
      5. Assert: payload contains "device" with "identifiers" array
      6. Assert: payload contains "has_entity_name": true
      7. Assert: payload.payload_on equals "ON"
      8. Assert: payload.optimistic equals false
    Expected Result: Switch discovery payload has all required fields
    Evidence: JSON output captured

  Scenario: All unique_ids are unique
    Tool: Bash
    Preconditions: src/mqtt-discovery.ts exists
    Steps:
      1. Run script that extracts all unique_id values from 14 configs
      2. Count unique values
      3. Assert: 14 unique values (no duplicates)
    Expected Result: All entities have distinct unique_ids
    Evidence: Terminal output captured
  ```

  **Commit**: YES
  - Message: `feat(mqtt): add MQTT Discovery payload generation for all 14 entities`
  - Files: `src/mqtt-discovery.ts`
  - Pre-commit: `npx tsc --noEmit && npx biome check src/`

---

- [x] 5. Bridge Core Module

  **What to do**:
  - Create `src/bridge.ts` — the core orchestrator. This is the most complex module. It manages:

  **A. Action Queue (command serialization)**:
  - Implement a simple async queue that serializes all JebaoDevice method calls (`sendAction`, `retrieveData`)
  - Queue processes one action at a time: dequeue → execute → wait for promise → next
  - After each `sendAction()`, automatically enqueue a `retrieveData()` to get updated state
  - If pump is disconnected, reject queued commands immediately with clear error
  - Export as a class or module: `ActionQueue`

  **B. MQTT Client Lifecycle**:
  - Connect to MQTT broker with LWT: `will: { topic: '<deviceId>/availability', payload: 'offline', qos: 1, retain: true }`
  - On connect: publish `'online'` to availability (retain, qos 1), subscribe to `homeassistant/status` (qos 0), subscribe to all 9 command topics (`*/set`, qos 1), publish all 14 discovery configs (retain, qos 1)
  - On `homeassistant/status` = `'online'`: re-publish all 14 discovery configs + current state
  - On command message (`*/set`): parse topic to extract entity ID, look up in COMMAND_MAP, enqueue `sendAction()` with the correct buffer
  - MQTT message handler must validate payload is `'ON'` or `'OFF'`, log and ignore invalid payloads

  **C. JebaoDevice Lifecycle**:
  - Create `JebaoDevice` with `autoReconnect: true` from `config.deviceIp`
  - On `'connected'`: log, call `login()` → `retrieveData()` through the action queue, update binary sensor `connected` to `'ON'`
  - On `'data'`: store state, publish all state topics to MQTT (retain, qos 0): master/state, pumpN/state, pumpN_cron/state (as `'ON'`/`'OFF'`), pumpN_repeat_day (as string number)
  - On `'disconnected'`: log, update binary sensor `connected` to `'OFF'`. Do NOT clear last known state (keep publishing last known values). Commands received while disconnected are ignored (logged as warning).
  - On `'error'`: handle both `(Error)` and `(string, Buffer)` signatures. Log with pino at error level. Do NOT crash.
  - Set up polling: `setInterval` → enqueue `retrieveData()` every `config.pollInterval` ms (only if connected)

  **D. State Publication**:
  - Map `JebaoPumpData` to MQTT topics:
    - `data.active` → `<base>/master/state` → `'ON'`/`'OFF'`
    - `data.pumpN.active` → `<base>/pumpN/state` → `'ON'`/`'OFF'`
    - `data.pumpN.cron` → `<base>/pumpN_cron/state` → `'ON'`/`'OFF'`
    - `data.pumpN.repeatDay` → `<base>/pumpN_repeat_day/state` → number as string
    - TCP connected → `<base>/connected/state` → `'ON'`/`'OFF'`

  **E. Graceful Shutdown**:
  - Export a `shutdown()` method that:
    1. Stops the polling interval
    2. Drains/clears the action queue (reject pending items)
    3. Publishes `'offline'` to availability (retain, qos 1)
    4. Publishes `'OFF'` to connected binary sensor
    5. Calls `device.destroy()` wrapped in try/catch
    6. Calls `mqttClient.endAsync()` (or `end()` with callback)
    7. Logs shutdown complete

  **F. Logging**:
  - Create pino logger instance with `level` from config
  - Use child loggers for subsystems: `logger.child({ module: 'mqtt' })`, `logger.child({ module: 'jebao' })`, `logger.child({ module: 'queue' })`
  - Log all significant events: connection, disconnection, commands received, commands sent, state published, errors

  **Must NOT do**:
  - Do NOT implement command queue for disconnected state (reject immediately)
  - Do NOT use `as any` to work around type issues with MQTT or Jebao library
  - Do NOT use polling as the primary state update mechanism (use `'data'` event; polling is a backup)
  - Do NOT crash on pump errors (log and continue)
  - Do NOT publish state on a fixed timer — only publish when `'data'` event fires

  **Recommended Agent Profile**:
  - **Category**: `unspecified-high`
    - Reason: Most complex module — action queue, dual lifecycle management (MQTT + pump), state mapping, error handling, graceful shutdown. Requires careful orchestration.
  - **Skills**: []
  - **Skills Evaluated but Omitted**:
    - No specialized skills needed, but agent should be thorough

  **Parallelization**:
  - **Can Run In Parallel**: NO
  - **Parallel Group**: Sequential (depends on Tasks 2, 3, 4)
  - **Blocks**: Task 6
  - **Blocked By**: Tasks 2, 3, 4

  **References**:

  **Pattern References**:
  - `/home/coder/projects/jebao-pump/jebao-dosing-pump-md-4.4-express/router.js:40-48` — Production-proven pump connection lifecycle: connected → login → retrieveData
  - `/home/coder/projects/jebao-pump/jebao-dosing-pump-md-4.4-express/router.js:22-27` — State caching pattern on 'data' event
  - `/home/coder/projects/jebao-pump/jebao-dosing-pump-md-4.4/lib/device.js:226-252` — `_sendAndRegisterForResponse` showing the coalescence gotcha (why queue is needed)

  **API/Type References**:
  - `src/types/jebao.d.ts` — JebaoDevice, JebaoActions, JebaoPumpData types
  - `src/types/index.ts` — BridgeConfig, CommandMapping, COMMAND_MAP
  - `src/config.ts` — loadConfig() function
  - `src/mqtt-discovery.ts` — getAllDiscoveryConfigs() function
  - `AGENTS.md:600-620` — COMMAND_MAP mapping definition (entity ID → JebaoActions buffer)

  **Documentation References**:
  - `AGENTS.md:566-598` — Complete startup and runtime data flow sequences
  - `AGENTS.md:625-639` — Known risks and limitations (race conditions, state desync, reconnection)
  - `AGENTS.md:286-292` — Availability (LWT) specification

  **External References**:
  - mqtt.js API: https://github.com/mqttjs/MQTT.js — Client options, publish/subscribe API, LWT configuration
  - pino API: https://getpino.io — Logger creation, child loggers, log levels

  **WHY Each Reference Matters**:
  - `router.js:40-48`: The connected → login → retrieveData sequence has been running in production for 3+ years. Replicate exactly.
  - `device.js:226-252`: Understanding the coalescence mechanism is critical for implementing the action queue correctly. The queue ensures only one action is in-flight at a time.
  - `AGENTS.md:600-620`: The COMMAND_MAP is the bridge between MQTT command topics and JebaoActions buffers — must be implemented exactly.
  - `AGENTS.md:566-598`: The startup sequence defines the exact order of operations. Missing a step (e.g., subscribing to homeassistant/status) breaks HA integration.

  **Acceptance Criteria**:

  - [ ] `src/bridge.ts` exists and exports `JebaoBridge` class (or equivalent)
  - [ ] `npx tsc --noEmit` exits with code 0
  - [ ] `npx biome check src/bridge.ts` exits with code 0
  - [ ] Action queue serializes concurrent commands (no parallel sendAction calls)
  - [ ] After sendAction, retrieveData is automatically enqueued
  - [ ] MQTT client connects with LWT configured
  - [ ] Birth message ('online') published on MQTT connect
  - [ ] All 14 discovery configs published on MQTT connect
  - [ ] homeassistant/status subscription established
  - [ ] All 9 command topics subscribed (*/set)
  - [ ] 'data' event handler publishes state to all MQTT state topics
  - [ ] 'error' handler accepts both (Error) and (string, Buffer) signatures
  - [ ] Graceful shutdown: stops queue, publishes offline, destroys device, ends MQTT client
  - [ ] Pino logging used throughout with child loggers

  **Agent-Executed QA Scenarios:**

  ```
  Scenario: Bridge module compiles and exports correctly
    Tool: Bash
    Preconditions: All prior tasks complete (1-4)
    Steps:
      1. Run: npx tsc --noEmit
      2. Assert: exit code 0
      3. Run: npx biome check src/bridge.ts
      4. Assert: exit code 0
    Expected Result: Module compiles and passes linting
    Evidence: Terminal output captured

  Scenario: Bridge module is importable
    Tool: Bash
    Preconditions: src/bridge.ts exists
    Steps:
      1. Run: npx tsx -e "const bridge = require('./src/bridge'); console.log(typeof bridge);"
      2. Assert: exit code 0
      3. Assert: output is "object" or "function"
    Expected Result: Module exports are accessible
    Evidence: Terminal output captured
  ```

  **Commit**: YES
  - Message: `feat(bridge): add core MQTT-Jebao bridge with action queue, state sync, and graceful shutdown`
  - Files: `src/bridge.ts`
  - Pre-commit: `npx tsc --noEmit && npx biome check src/`

---

- [x] 6. Entry Point

  **What to do**:
  - Create `src/index.ts`:
    - Import `loadConfig` from `./config`
    - Import `JebaoBridge` (or equivalent) from `./bridge`
    - Import `pino` for root logger
    - Create root logger with level from config (or `LOG_LEVEL` env var)
    - Call `loadConfig()` — if it throws, log the error and `process.exit(1)`
    - Instantiate the bridge with config and logger
    - Call `bridge.start()` — connect to MQTT and pump
    - Register signal handlers:
      - `SIGTERM`: call `bridge.shutdown()` then `process.exit(0)`
      - `SIGINT`: call `bridge.shutdown()` then `process.exit(0)`
    - Handle uncaught exceptions: log with pino, call `bridge.shutdown()`, `process.exit(1)`
    - Handle unhandled rejections: log with pino, call `bridge.shutdown()`, `process.exit(1)`
    - Log startup message with config summary (device IP, MQTT broker, device ID)

  **Must NOT do**:
  - Do NOT add HTTP server or any Express routes
  - Do NOT import or use JebaoDiscovery (UDP discovery is out of scope)
  - Do NOT catch errors from bridge.start() silently — let them propagate to unhandled rejection handler

  **Recommended Agent Profile**:
  - **Category**: `quick`
    - Reason: Small glue file, mostly wiring existing modules together
  - **Skills**: []
  - **Skills Evaluated but Omitted**:
    - No special skills needed

  **Parallelization**:
  - **Can Run In Parallel**: NO
  - **Parallel Group**: Sequential (depends on Tasks 3, 5)
  - **Blocks**: Tasks 7, 8
  - **Blocked By**: Tasks 3, 5

  **References**:

  **Pattern References**:
  - `/home/coder/projects/jebao-pump/jebao-dosing-pump-md-4.4-express/server.js` — Express entry point pattern: validate config → create app → start listening. Similar structure for our bridge.

  **API/Type References**:
  - `src/config.ts` — `loadConfig()` function
  - `src/bridge.ts` — `JebaoBridge` class, `start()` and `shutdown()` methods

  **WHY Each Reference Matters**:
  - `server.js`: Shows the minimal startup pattern used in production (config validation → module creation → start). We follow the same structure but with MQTT instead of HTTP.

  **Acceptance Criteria**:

  - [ ] `src/index.ts` exists
  - [ ] `npx tsc --noEmit` exits with code 0
  - [ ] `npx biome check src/index.ts` exits with code 0
  - [ ] `npm run build` produces `dist/index.js`
  - [ ] Running without env vars: `node dist/index.js` exits with code 1 and error message about missing DEVICE_IP
  - [ ] SIGTERM/SIGINT handlers registered
  - [ ] Uncaught exception handler registered

  **Agent-Executed QA Scenarios:**

  ```
  Scenario: Build produces valid JavaScript output
    Tool: Bash
    Preconditions: All source files complete (Tasks 1-5), npm install done
    Steps:
      1. Run: npm run build
      2. Assert: exit code 0
      3. Assert: dist/index.js exists
      4. Assert: dist/bridge.js exists
      5. Assert: dist/config.js exists
      6. Assert: dist/mqtt-discovery.js exists
    Expected Result: TypeScript compiles to dist/ successfully
    Evidence: ls dist/ output captured

  Scenario: Process exits with error when no env vars set
    Tool: Bash
    Preconditions: npm run build complete
    Steps:
      1. Run: node dist/index.js 2>&1; echo "EXIT:$?"
      2. Assert: output contains "DEVICE_IP" (error message)
      3. Assert: output contains "EXIT:1"
    Expected Result: Clear error and exit code 1
    Evidence: Terminal output captured

  Scenario: Full Biome + TypeScript check on all source files
    Tool: Bash
    Preconditions: All source files exist
    Steps:
      1. Run: npx tsc --noEmit
      2. Assert: exit code 0
      3. Run: npx biome check src/
      4. Assert: exit code 0
    Expected Result: Zero errors across entire codebase
    Evidence: Terminal output captured
  ```

  **Commit**: YES
  - Message: `feat(main): add entry point with signal handling and startup orchestration`
  - Files: `src/index.ts`
  - Pre-commit: `npx tsc --noEmit && npx biome check src/ && npm run build`

---

- [x] 7. Unit Tests

  **What to do**:
  - Create `src/__tests__/config.test.ts`:
    - Test `loadConfig()` with all required env vars → returns correct BridgeConfig
    - Test missing `DEVICE_IP` → throws with clear message
    - Test missing `MQTT_BROKER_URL` → throws with clear message
    - Test invalid `MQTT_BROKER_URL` → throws
    - Test default values applied correctly (`deviceId`, `discoveryPrefix`, `pollInterval`)
    - Test custom values override defaults
    - Test `POLL_INTERVAL` parsing (valid integer, invalid string, below minimum)
  - Create `src/__tests__/mqtt-discovery.test.ts`:
    - Test `getAllDiscoveryConfigs()` returns exactly 14 items
    - Test each discovery payload has `origin`, `device`, `unique_id`, `availability`
    - Test all `unique_id` values are unique (no duplicates)
    - Test switch payloads have `command_topic`, `state_topic`, `payload_on: "ON"`, `payload_off: "OFF"`, `optimistic: false`
    - Test sensor payloads have `state_topic`
    - Test binary sensor has `device_class: "connectivity"`
    - Test discovery topics follow correct pattern: `<prefix>/<component>/<nodeId>/<objectId>/config`
    - Test `has_entity_name: true` on all entities
  - Create `src/__tests__/command-mapping.test.ts`:
    - Test COMMAND_MAP has all 9 entities (master, pump1-4, pump1_cron-pump4_cron)
    - Test each mapping has `on` and `off` properties that are Buffers
    - Test topic parsing: MQTT topic `jebao_md44/pump1/set` → entity ID `pump1`
    - Test payload mapping: `'ON'` → `JebaoActions.pump1_start`, `'OFF'` → `JebaoActions.pump1_stop`
  - Use `node:test` (describe/it) and `node:assert` (strictEqual, deepStrictEqual, throws)
  - Run with `tsx`: `npx tsx --test src/__tests__/**/*.test.ts`

  **Must NOT do**:
  - Do NOT install jest, vitest, mocha, or any test framework (use node:test)
  - Do NOT test the Jebao library itself
  - Do NOT require a real MQTT broker or real pump
  - Do NOT test bridge.ts end-to-end (that would require mocking two complex systems — keep to unit tests)

  **Recommended Agent Profile**:
  - **Category**: `unspecified-low`
    - Reason: Well-scoped unit tests with clear inputs/outputs. Straightforward assertions.
  - **Skills**: []
  - **Skills Evaluated but Omitted**:
    - No special skills needed for standard unit tests

  **Parallelization**:
  - **Can Run In Parallel**: YES
  - **Parallel Group**: Wave 2 (with Task 8)
  - **Blocks**: Task 9
  - **Blocked By**: Tasks 3, 4, 5, 6

  **References**:

  **Pattern References**:
  - `/home/coder/projects/jebao-pump/jebao-dosing-pump-md-4.4/test/lib/testServer.js` — Library's own test mock server pattern (for reference, not direct use in our tests)

  **API/Type References**:
  - `src/config.ts` — `loadConfig()` to test
  - `src/mqtt-discovery.ts` — `getAllDiscoveryConfigs()`, `buildSwitchDiscoveryPayload()` to test
  - `src/types/index.ts` — BridgeConfig, CommandMapping types for assertions

  **Documentation References**:
  - `AGENTS.md:244-270` — Entity tables to validate discovery payloads against
  - `AGENTS.md:298-308` — Env var spec to validate config against

  **External References**:
  - Node.js test runner: https://nodejs.org/api/test.html — API for describe/it/beforeEach
  - Node.js assert: https://nodejs.org/api/assert.html — strictEqual, deepStrictEqual, throws

  **WHY Each Reference Matters**:
  - `AGENTS.md:244-270`: The entity tables define the expected count (14) and properties of each entity. Tests must validate against this spec.
  - `AGENTS.md:298-308`: Config tests must verify each env var is handled correctly — required, optional, defaults.

  **Acceptance Criteria**:

  - [ ] `src/__tests__/config.test.ts` exists with ≥7 test cases
  - [ ] `src/__tests__/mqtt-discovery.test.ts` exists with ≥8 test cases
  - [ ] `src/__tests__/command-mapping.test.ts` exists with ≥4 test cases
  - [ ] `npm test` exits with code 0
  - [ ] All tests pass (zero failures)
  - [ ] `npx biome check src/__tests__/` exits with code 0

  **Agent-Executed QA Scenarios:**

  ```
  Scenario: All unit tests pass
    Tool: Bash
    Preconditions: All source files and test files exist
    Steps:
      1. Run: npm test
      2. Assert: exit code 0
      3. Assert: output shows no failures
      4. Assert: output shows test count ≥ 19
    Expected Result: All tests green
    Evidence: Test runner output captured

  Scenario: Tests are Biome-compliant
    Tool: Bash
    Preconditions: Test files exist
    Steps:
      1. Run: npx biome check src/__tests__/
      2. Assert: exit code 0
    Expected Result: Test files pass linting
    Evidence: Terminal output captured
  ```

  **Commit**: YES
  - Message: `test: add unit tests for config, MQTT discovery, and command mapping`
  - Files: `src/__tests__/config.test.ts`, `src/__tests__/mqtt-discovery.test.ts`, `src/__tests__/command-mapping.test.ts`
  - Pre-commit: `npm test && npx biome check src/__tests__/`

---

- [x] 8. Docker & Deployment Files

  **What to do**:
  - Create `Dockerfile` — multi-stage build:
    - **Build stage** (`builder`): `node:18-alpine`, WORKDIR `/usr/app`, copy `package*.json` + `tsconfig.json`, `npm ci`, copy `src/`, `npm run build`
    - **Production stage**: `node:18-alpine`, WORKDIR `/usr/app`, copy `package*.json`, `npm ci --omit=dev`, copy `dist/` from builder, `CMD ["node", "dist/index.js"]`
    - No EXPOSE needed (no HTTP ports)
    - No USER directive needed for Alpine (runs as root in container, acceptable for IoT bridge)
  - Create `docker-compose.yml`:
    - Service: `app`
    - Image: `tancou/jebao-dosing-pump-md-4.4-mqtt-home-assistant:${TAG}`
    - Build context: `.`
    - Environment: `DEVICE_IP`, `MQTT_BROKER_URL`, `MQTT_USERNAME`, `MQTT_PASSWORD`, `DEVICE_ID` from .env
    - `restart: unless-stopped`
    - No ports mapping (MQTT is outbound only)
    - No volumes needed

  **Must NOT do**:
  - Do NOT add EXPOSE directive (no HTTP server)
  - Do NOT add health check in Dockerfile (MQTT availability topic serves as health indicator)
  - Do NOT install devDependencies in production stage

  **Recommended Agent Profile**:
  - **Category**: `quick`
    - Reason: Dockerfile and docker-compose are templated from AGENTS.md
  - **Skills**: []
  - **Skills Evaluated but Omitted**:
    - No special skills needed

  **Parallelization**:
  - **Can Run In Parallel**: YES
  - **Parallel Group**: Wave 2 (with Task 7)
  - **Blocks**: Task 9
  - **Blocked By**: Task 6

  **References**:

  **Pattern References**:
  - `AGENTS.md:521-536` — Exact Dockerfile template (multi-stage build for TypeScript)
  - `AGENTS.md:541-555` — Exact docker-compose.yml template
  - `/home/coder/projects/jebao-pump/jebao-dosing-pump-md-4.4-express/Dockerfile` — Production-proven Dockerfile for the same hardware platform

  **Documentation References**:
  - `AGENTS.md:557-562` — Production environment description (VM, broker, HA setup)

  **WHY Each Reference Matters**:
  - `AGENTS.md:521-536`: The multi-stage build template is pre-validated for TypeScript + CommonJS. Follow it closely — only change is no EXPOSE.
  - `AGENTS.md:541-555`: docker-compose template matches the existing Express deployment pattern on the same VM.

  **Acceptance Criteria**:

  - [ ] `Dockerfile` exists with multi-stage build
  - [ ] `docker-compose.yml` exists with correct service definition
  - [ ] `docker build -t jebao-mqtt-test .` succeeds (exit code 0)
  - [ ] Built image does NOT contain devDependencies
  - [ ] Built image contains `dist/index.js`

  **Agent-Executed QA Scenarios:**

  ```
  Scenario: Docker build succeeds
    Tool: Bash
    Preconditions: All source files exist, Dockerfile exists
    Steps:
      1. Run: docker build -t jebao-mqtt-test .
      2. Assert: exit code 0
      3. Assert: output shows successful build
    Expected Result: Docker image built successfully
    Evidence: Build output captured

  Scenario: Docker image contains correct files and no devDeps
    Tool: Bash
    Preconditions: Docker image built
    Steps:
      1. Run: docker run --rm jebao-mqtt-test ls dist/
      2. Assert: output contains "index.js"
      3. Assert: output contains "bridge.js"
      4. Assert: output contains "config.js"
      5. Run: docker run --rm jebao-mqtt-test ls node_modules/.package-lock.json 2>&1 || true
      6. Run: docker run --rm jebao-mqtt-test node -e "try { require('typescript'); console.log('HAS_TS'); } catch { console.log('NO_TS'); }"
      7. Assert: output is "NO_TS" (typescript not in production)
    Expected Result: Image has dist/ but no devDependencies
    Evidence: Terminal output captured

  Scenario: Docker container exits with error when no env vars
    Tool: Bash
    Preconditions: Docker image built
    Steps:
      1. Run: docker run --rm jebao-mqtt-test 2>&1; echo "EXIT:$?"
      2. Assert: output contains "DEVICE_IP"
      3. Assert: output contains "EXIT:1"
    Expected Result: Container fails gracefully with config error
    Evidence: Terminal output captured
  ```

  **Commit**: YES
  - Message: `chore(docker): add Dockerfile and docker-compose for deployment`
  - Files: `Dockerfile`, `docker-compose.yml`
  - Pre-commit: `docker build -t jebao-mqtt-test .`

---

- [x] 9. README Documentation

  **What to do**:
  - Create `README.md` with:
    - Project title and description (MQTT bridge for Jebao MD 4.4 → Home Assistant)
    - Features list (14 entities, auto-discovery, LWT, graceful shutdown, structured logging)
    - Prerequisites (Node.js 18+, MQTT broker, Jebao pump on local network, Home Assistant with MQTT integration)
    - Quick start with Docker Compose (recommended):
      1. Clone repo
      2. Copy `.env.example` to `.env`
      3. Edit `.env` with device IP and MQTT broker URL
      4. `docker compose up -d`
    - Quick start without Docker:
      1. Clone repo
      2. `npm install && npm run build`
      3. Set env vars
      4. `npm start`
    - Configuration table (all env vars with descriptions and defaults)
    - Home Assistant entities table (all 14 entities with names and types)
    - MQTT topics reference (all topics with direction and payload format)
    - Development section: `npm run dev`, `npm test`, `npm run lint`
    - Troubleshooting section:
      - "Only one TCP connection allowed" (close Jebao app first)
      - "Entities show unavailable" (check MQTT broker, check pump IP)
      - Log level debugging: `LOG_LEVEL=debug`
    - License (MIT — reference existing LICENSE file)
    - Credits (link to jebao-dosing-pump-md-4.4 library)

  **Must NOT do**:
  - Do NOT include implementation details or architecture docs (AGENTS.md serves that purpose)
  - Do NOT include API documentation (there's no HTTP API)
  - Do NOT add badges or CI status (no CI configured yet)

  **Recommended Agent Profile**:
  - **Category**: `writing`
    - Reason: Documentation task requiring clear, user-facing technical writing
  - **Skills**: []
  - **Skills Evaluated but Omitted**:
    - No special skills needed for Markdown documentation

  **Parallelization**:
  - **Can Run In Parallel**: NO
  - **Parallel Group**: Wave 3 (final task)
  - **Blocks**: None
  - **Blocked By**: Tasks 7, 8

  **References**:

  **Pattern References**:
  - `/home/coder/projects/jebao-pump/jebao-dosing-pump-md-4.4-express/README.md` — Express server README style and structure (reference for tone and format)

  **Documentation References**:
  - `AGENTS.md:298-308` — Env var table (copy for README configuration section)
  - `AGENTS.md:244-270` — Entity tables (copy for README entities section)
  - `AGENTS.md:273-283` — MQTT topics (copy for README topics reference)
  - `AGENTS.md:521-555` — Docker setup (reference for README quick start)

  **WHY Each Reference Matters**:
  - `AGENTS.md:298-308`: Users need the exact same env var table with descriptions. Copy and format for end users.
  - `AGENTS.md:244-270`: Users want to know what entities will appear in Home Assistant. This table provides that.
  - Express README: Provides the tone and style that the project owner uses for documentation.

  **Acceptance Criteria**:

  - [ ] `README.md` exists and is not the placeholder
  - [ ] Contains project description
  - [ ] Contains Docker quick start section
  - [ ] Contains non-Docker quick start section
  - [ ] Contains configuration table with all 7 env vars
  - [ ] Contains entity list (14 entities)
  - [ ] Contains troubleshooting section
  - [ ] Contains development section

  **Agent-Executed QA Scenarios:**

  ```
  Scenario: README contains all required sections
    Tool: Bash
    Preconditions: README.md written
    Steps:
      1. Run: grep -c "## " README.md
      2. Assert: at least 6 section headings
      3. Run: grep -c "DEVICE_IP" README.md
      4. Assert: at least 2 occurrences (config table + quick start)
      5. Run: grep -c "docker" README.md (case insensitive)
      6. Assert: at least 3 occurrences
      7. Run: grep -c "pump1" README.md
      8. Assert: at least 1 occurrence (entity list)
    Expected Result: README has all key sections and references
    Evidence: Grep counts captured
  ```

  **Commit**: YES
  - Message: `docs: add comprehensive README with setup, configuration, and troubleshooting`
  - Files: `README.md`
  - Pre-commit: None

---

## Commit Strategy

| After Task | Message | Files | Verification |
|------------|---------|-------|--------------|
| 1 | `chore(setup): scaffold project with package.json, tsconfig, biome, and dotfiles` | package.json, package-lock.json, tsconfig.json, biome.json, .gitignore, .dockerignore, .env.example | `npx tsc --showConfig` |
| 2 | `feat(types): add Jebao library type declarations and bridge types` | src/types/jebao.d.ts, src/types/index.ts | `npx tsc --noEmit` |
| 3 | `feat(config): add environment variable parsing and validation` | src/config.ts | `npx tsc --noEmit && npx biome check src/` |
| 4 | `feat(mqtt): add MQTT Discovery payload generation for all 14 entities` | src/mqtt-discovery.ts | `npx tsc --noEmit && npx biome check src/` |
| 5 | `feat(bridge): add core MQTT-Jebao bridge with action queue, state sync, and graceful shutdown` | src/bridge.ts | `npx tsc --noEmit && npx biome check src/` |
| 6 | `feat(main): add entry point with signal handling and startup orchestration` | src/index.ts | `npx tsc --noEmit && npx biome check src/ && npm run build` |
| 7 | `test: add unit tests for config, MQTT discovery, and command mapping` | src/__tests__/*.test.ts | `npm test` |
| 8 | `chore(docker): add Dockerfile and docker-compose for deployment` | Dockerfile, docker-compose.yml | `docker build -t jebao-mqtt-test .` |
| 9 | `docs: add comprehensive README with setup, configuration, and troubleshooting` | README.md | None |

---

## Success Criteria

### Verification Commands
```bash
# TypeScript compiles without errors
npx tsc --noEmit
# Expected: exit code 0, no output

# Biome passes on all source files
npx biome check src/
# Expected: exit code 0

# All unit tests pass
npm test
# Expected: exit code 0, ≥19 tests pass, 0 failures

# Build produces output
npm run build && ls dist/index.js
# Expected: dist/index.js exists

# Docker build succeeds
docker build -t jebao-mqtt-test .
# Expected: exit code 0

# Running without config fails gracefully
node dist/index.js 2>&1
# Expected: error mentioning DEVICE_IP, exit code 1
```

### Final Checklist
- [ ] All "Must Have" items present (9 switches, 4 sensors, 1 binary sensor, LWT, HA restart detection, command serialization, graceful shutdown, pino logging, unit tests, Docker)
- [ ] All "Must NOT Have" items absent (no HTTP, no UDP discovery, no multi-pump, no cron editing, no `as any`, no abbreviated keys)
- [ ] All 9 commits made with descriptive messages
- [ ] `npx tsc --noEmit` passes
- [ ] `npx biome check src/` passes
- [ ] `npm test` passes (≥19 tests, 0 failures)
- [ ] `docker build .` succeeds
- [ ] README.md is complete and not a placeholder

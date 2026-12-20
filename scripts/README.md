# OSMU Scripts Catalog

All PowerShell automation scripts stay in `scripts/` so GitHub Actions workflows (`.github/workflows/*.yml`) and local wrappers keep stable paths.

## Quick Entrypoints

| Command | Purpose |
| --- | --- |
| `.\run-demo.cmd` | Build & start local Docker Compose portfolio demo (auto-picks free ports) |
| `.\scripts\portfolio-demo.ps1 -Action Status` | Check running Compose demo status |
| `.\scripts\verify-local.ps1` | Run full local verification (scripts syntax, backend tests, frontend unit/build, Docker) |
| `.\scripts\verify-local.ps1 -SkipDocker` | Run backend + frontend verification without Docker |
| `node .\scripts\capture-portfolio-screenshots.mjs` | Capture portfolio screenshots into `docs/assets/` via Playwright |

## Script Categories

### 1. Demo & Portfolio (`*-demo*.ps1`, `portfolio-demo.ps1`, `seed-*.ps1`)
- `portfolio-demo.ps1`: Portfolio demo launcher (`Start`, `Stop`, `Reset`, `Status`, `Help`) with automatic port conflict avoidance.
- `start-local-demo.ps1` / `stop-local-demo.ps1` / `seed-local-demo.ps1`: Local MariaDB + MinIO + Spring Boot + Vue Compose lifecycle.
- `start-frontend-mock-demo.ps1` / `stop-frontend-mock-demo.ps1` / `verify-frontend-mock-demo.ps1`: Standalone frontend + mock API server (`osmu-frontend/mock-api/server.mjs`).
- `backup-local-demo.ps1` / `restore-local-demo.ps1`: Local MariaDB + MinIO backup/restore helpers.
- `capture-portfolio-screenshots.mjs`: Regenerates `docs/assets/portfolio-*.png` screenshots at `1440x900`.

### 2. Local Verification & CI Gates (`verify-*.ps1`)
- `verify-local.ps1`: Master local verification script.
- `verify-browser-e2e-mock-demo.ps1` / `verify-browser-e2e-local-demo.ps1`: Playwright end-to-end verification.
- `verify-migrations.ps1`, `verify-metadata-index-coverage.ps1`, `verify-object-list-query-pushdown.ps1`: MariaDB & Flyway checks.
- `verify-openapi-contract.ps1`, `verify-s3-client-smoke.ps1`, `verify-s3-compatibility-boundary.ps1`: API & S3 compatibility checks.
- `verify-helm-chart.ps1`, `verify-k8s-manifests.ps1`, `verify-tls-ingress.ps1`, `verify-container-hardening.ps1`: Infrastructure & security checks.

### 3. Operations Readiness & Evidence (`*-operations-*.ps1`, `write-*.ps1`, `finalize-*.ps1`)
- `write-operations-readiness.ps1` / `finalize-operations-readiness.ps1` / `write-operations-readiness-convergence.ps1`: Evaluate and converge the 102 operations readiness checks into `.osmu-run/`.
- `write-operations-operator-input-worksheet.ps1` / `write-operations-operator-input-values-profile.ps1` / `write-operations-operator-input-values-check.ps1`: Prepare and validate operator workflow inputs.
- `write-operations-dispatch-preflight.ps1` / `invoke-operations-evidence-plan.ps1` / `import-operations-readiness-artifacts.ps1`: Preflight, dispatch, and import CI workflow evidence.

### 4. Kubernetes & Disaster Recovery (`*kubernetes*.ps1`, `deploy-osmu-dev-k8s.ps1`)
- `deploy-osmu-dev-k8s.ps1`: Deploy the `osmu-dev` Kustomize overlay.
- `run-kubernetes-backup-drill.ps1` / `run-kubernetes-restore-drill.ps1` / `run-kubernetes-dr-drill.ps1` / `finalize-kubernetes-dr-drill.ps1`: K8s backup & DR drill automation.
- `sync-kubernetes-operations-reports.ps1`: Sync readiness reports into Kubernetes ConfigMaps.

### 5. Toolchains (`*-toolchain.ps1`)
- `java-toolchain.ps1`: Auto-discovers JDK 17+ across `JAVA_HOME`, system installs, temp directories, and `~/.gradle/jdks`.
- `docker-toolchain.ps1` / `runtime-toolchain.ps1`: Auto-discovers Docker CLI and runtime paths.

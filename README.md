<div align="center">

# OSMU

**Object Storage Management Utility** — Self-hosted, S3-compatible private object storage console and enterprise control plane, built for teams moving cleanly from a one-command local demo to Kubernetes PVC-backed operations.

<p>
  <strong>🇺🇸 English</strong> &nbsp;|&nbsp; <a href="README.ko.md"><strong>🇰🇷 한국어 (Korean)</strong></a>
</p>

<p>
  <img src="https://img.shields.io/badge/Spring%20Boot-4.1-2E7D32?style=flat-square&logo=springboot&logoColor=white" alt="Spring Boot 4.1" />
  <img src="https://img.shields.io/badge/Java-17-ED8B00?style=flat-square&logo=openjdk&logoColor=white" alt="Java 17" />
  <img src="https://img.shields.io/badge/Vue-3.5-42B883?style=flat-square&logo=vuedotjs&logoColor=white" alt="Vue 3.5" />
  <img src="https://img.shields.io/badge/Vite-8-646CFF?style=flat-square&logo=vite&logoColor=white" alt="Vite 8" />
  <img src="https://img.shields.io/badge/MinIO-S3%20Compatible-C72E49?style=flat-square&logo=minio&logoColor=white" alt="MinIO" />
  <img src="https://img.shields.io/badge/MariaDB-11.4-003545?style=flat-square&logo=mariadb&logoColor=white" alt="MariaDB 11.4" />
  <img src="https://img.shields.io/badge/Kubernetes-Helm%203-326CE5?style=flat-square&logo=kubernetes&logoColor=white" alt="Kubernetes & Helm 3" />
  <img src="https://img.shields.io/badge/Tests-Unit%20%26%20Playwright%20E2E-2EAD33?style=flat-square&logo=playwright&logoColor=white" alt="Playwright E2E" />
</p>

</div>

---

## At a Glance

OSMU wraps raw S3 object storage (`MinIO`) in a complete multi-role control plane (`Spring Boot` + `MariaDB` + `Vue 3`). Instead of handing out root storage credentials, teams get scoped S3 access keys, guided bucket workflows, policies, audit trails, chargeback previews, and Kubernetes readiness tooling inside a unified **Dark Obsidian / Light** console.

| Role | Primary Workspace | What They Do |
| :--- | :--- | :--- |
| **USER / Developer** | Quick Start · Storage · Objects · Developer | Create buckets, issue bucket-scoped S3 keys, upload/share files, copy AWS CLI/SDK snippets |
| **ORG_ADMIN** | Admin (Scoped) · Storage · Objects | Manage users/teams within their organization and inspect org usage & chargeback alerts |
| **ADMIN** | Dashboard · Admin · Audit | Approve storage profiles/layouts, configure quotas/lifecycle/share policies, review readiness & DR |
| **AUDITOR** | Dashboard · Audit | Read-only inspection of audit logs, CSV exports, backup status, and security posture |

---

## Product Tour

> Redesigned with a **CloudXDR-inspired Dark Obsidian** default theme, instant **Dark / Light** toggle, **Korean / English** i18n, fixed icon sidebar with Korean role hints, global breadcrumb utility bar, KPI strips, and numbered segmented workspace tabs (`01`, `02`, ...).

### Dashboard (Dark Default & Light Mode)
<p align="center">
  <img src="docs/assets/portfolio-dashboard.png" alt="OSMU Dashboard Dark Obsidian theme" width="49%" />
  <img src="docs/assets/portfolio-dashboard-light.png" alt="OSMU Dashboard Light theme" width="49%" />
</p>

### Quick Start & Storage Management
<p align="center">
  <img src="docs/assets/portfolio-quick-start.png" alt="OSMU 3-step Quick Start workflow" width="49%" />
  <img src="docs/assets/portfolio-storage.png" alt="OSMU Storage bucket management with KPI strip and step bar" width="49%" />
</p>

### Bucket Directory Storage Visualization
<p align="center">
  <img src="docs/assets/portfolio-directory-viz.png" alt="OSMU Bucket Directory Storage Visualization with Tree Explorer and Inspector" width="88%" />
</p>

### Object Explorer & Developer S3 Integration
<p align="center">
  <img src="docs/assets/portfolio-objects.png" alt="OSMU Objects explorer with prefix, search, tags, and trash view" width="49%" />
  <img src="docs/assets/portfolio-developer.png" alt="OSMU Developer S3 API console with numbered workspace tabs" width="49%" />
</p>

### Admin Governance & Built-in Dev-Docs
<p align="center">
  <img src="docs/assets/portfolio-admin.png" alt="OSMU Admin workspace with approval queue and security policies" width="49%" />
  <img src="docs/assets/portfolio-dev-docs.png" alt="OSMU built-in Dev-Docs portal for operators and AI agents" width="49%" />
</p>

<details>
  <summary><strong>Preview Login Screen (Admin / Developer Role Selector)</strong></summary>
  <p align="center">
    <img src="docs/assets/portfolio-login.png" alt="OSMU Login screen" width="76%" />
  </p>
</details>

| Workspace | Highlights |
| :--- | :--- |
| **Dashboard** | Concise storage capacity ring, data-flow ingress/egress chart, runtime health badges, customizable widgets, and expandable operations readiness |
| **Quick Start** | Guided 3-step flow: create bucket → issue scoped Access Key → copy ready-to-run `aws s3 cp` snippet |
| **Storage** | 4-card KPI strip, 3-step action guide, bucket lifecycle management, quota checks, Storage Profile requests (`Performance` / `Standard` / `Durable`), and interactive **Directory Storage Visualization** |
| **Objects** | Synced **Directory Storage Visualization**, prefix browser, search & tag filters, Active / Trash recovery, multipart upload with pause/resume, presigned URLs, versioning, and password/IP-restricted share links |
| **Developer** | Numbered tabs (`01`–`04`) for S3 endpoint discovery, readiness checklist, Access Key rotation/cleanup, SDK examples, and client compatibility matrix |
| **Admin** | Numbered tabs (`01`–`06`) for Approval Queue, Access Control, Policies (lifecycle/quota/share), Storage Layouts (RAID/JBOD planning), Chargeback Billing, and Org/Users |
| **Dev-Docs** | In-app role-filtered operating manual with system map, RBAC matrix, and copyable AI context |

---

## System Architecture

<p align="center">
  <img src="docs/assets/osmu-architecture.svg" alt="OSMU Full-Stack System Architecture" width="100%" />
</p>

```mermaid
flowchart LR
    U["Web User / S3 SDK / CI"] --> I["Ingress-Nginx"]
    I --> F["Vue 3.5 Console (Nginx)"]
    I --> B["Spring Boot 4.1 API & S3 Gateway"]
    B --> DB[("MariaDB 11.4\nAuth · Policies · Billing · Audit")]
    B --> S["MinIO Object Store\nBuckets · Objects · Versions"]
    S --> P["Docker Volume / Kubernetes PVC\nRAID · JBOD Profiles"]
```

| Layer | Technology | Responsibility |
| :--- | :--- | :--- |
| **Console UI** | Vue 3.5, Vue Router 5, Vite 8, Nginx | Dark/Light theme, KO/EN i18n, role-aware lazy-loaded workspaces, built-in Dev-Docs |
| **Control Plane & S3 API** | Java 17, Spring Boot 4.1, MinIO SDK 8.6 | JWT/Refresh rotation, LDAP/OIDC adapters, RBAC, SigV4 S3 API, policies, chargeback, audit |
| **Metadata Store** | MariaDB 11.4, Flyway (66+ migrations) | Users, orgs/teams, encrypted access keys, share links, lifecycle rules, billing, audit logs |
| **Object Storage** | MinIO (`S3`-compatible) + `mc` CLI | Bucket/object persistence, multipart uploads, tagging, lifecycle XML, scoped IAM policies |
| **Delivery & Operations** | Docker Compose, Kubernetes, Helm 3, GitHub Actions | Local 1-command demo, Helm chart with PVC/PDB/NetworkPolicy/CronJobs, CI verification |

---

## Kubernetes & CI/CD Deployment Topology

<p align="center">
  <img src="docs/assets/osmu-k8s-topology.svg" alt="OSMU Kubernetes Helm and CI/CD Deployment Topology" width="100%" />
</p>

---

## Core Capabilities

- **Bucket Directory Storage Visualization**: Aggregated `GET /api/buckets/{bucketName}/directory-tree` endpoint (up to `10,000` scanned objects, RBAC read-checked) powering 3 interactive views inside both **Storage** and **Objects**: **Tree Explorer + Directory Inspector** (expand/collapse, search, top-10 largest file preview, one-click jump to Objects), **Capacity Treemap** (proportional folder block map), and **File-Type & Top-Folder Distribution** (6 categories: Media, Image, Data, Document, Archive, Other).
- **S3-Compatible Object Workflow**: Path-style & virtual-hosted-style S3 endpoints (`/api/s3`), SigV4 verification, presigned GET/PUT URLs, chunked multipart upload with pause/resume, object versioning, soft-delete trash/restore, tagging, lifecycle XML, and password/IP-CIDR-restricted share links.
- **Identity, Access & RBAC**: JWT access/refresh token rotation, LDAP login adapter, OIDC authorization/JIT provisioning foundation, 4-role RBAC (`ADMIN`, `ORG_ADMIN`, `AUDITOR`, `USER`), multi-org & team bucket permissions, and scoped S3 Access Key issuance/rotation/bulk disable.
- **Storage Governance & FinOps**: Storage Profiles mapped to RAID 0–10 / JBOD layout simulation plans, storage expansion request/manifest/dry-run workflow, quota policies, ingress/egress/internal data-flow rollups, and chargeback pricing/invoice/alert workflows.
- **Operations Readiness & Recovery**: Structured readiness checks, backup/restore CronJobs (`mariadb-dump` + `mc mirror`), Prometheus metrics, audit logs with CSV export, and 30 GitHub Actions workflows covering build, E2E, container security, and evidence packages.
- **Modern Console UX**: CloudXDR Dark Obsidian default + Light mode (`osmu.ui.theme.v1`), Korean/English toggle, numbered segmented tabs, mobile-responsive layout (verified at `390x844`), and lazy-loaded route chunks.

---

## Quick Start

### Option A. Local Portfolio Demo (One Command)

**Prerequisites**: Docker Desktop running + Windows PowerShell / CMD

```powershell
.\run-demo.cmd
```

The launcher automatically picks free host ports if defaults are occupied, starts **MariaDB**, **MinIO**, **Backend**, and **Frontend**, seeds demo data, and prints final URLs and credentials. Local config stays in `infra/local/.env.portfolio` (gitignored).

| Service | Default URL |
| :--- | :--- |
| **Web Console** | `http://localhost:5173` |
| **REST / S3 API** | `http://localhost:8080/api` |
| **MinIO S3 API** | `http://localhost:9000` |
| **MinIO Console** | `http://localhost:9001` |

```powershell
.\run-demo.cmd Status    # Check running containers & ports
.\run-demo.cmd Stop      # Stop demo stack
.\run-demo.cmd Reset     # Wipe volumes and re-seed
.\run-demo.cmd -Verify   # Run automated smoke checks
```

> Detailed walkthrough: [PORTFOLIO_DEMO.md](PORTFOLIO_DEMO.md)

### Option B. Kubernetes Deployment (Helm 3)

**Prerequisites**: Kubernetes cluster with a default `StorageClass` (`local-path`, Longhorn, or cloud CSI), `ingress-nginx` controller, and `helm` v3.

```bash
# 1) Build frontend with Ingress-relative API path (important!)
cd osmu-frontend
VITE_API_BASE_URL=/api npm run build

# 2) Deploy via Helm chart (infra/helm/osmu)
#    Create osmu-secret with cryptographically random values first (never commit secrets).
helm upgrade --install osmu ./infra/helm/osmu \
  -n osmu --create-namespace \
  --set backend.image.repository=<registry>/osmu-backend \
  --set backend.image.tag=<tag> \
  --set frontend.image.repository=<registry>/osmu-frontend \
  --set frontend.image.tag=<tag> \
  --set ingress.className=nginx \
  --set ingress.host=osmu.example.com

kubectl -n osmu rollout status deployment/osmu-backend deployment/osmu-frontend
```

> Full chart options and overrides: [infra/helm/osmu/README.md](infra/helm/osmu/README.md)

---

## Documentation & Reports

| Document | Language | Description |
| :--- | :---: | :--- |
| [README.ko.md](README.ko.md) | KO | Full Korean README with identical visuals and setup guides |
| [PORTFOLIO_DEMO.md](PORTFOLIO_DEMO.md) | KO / EN | Local demo presenter guide and troubleshooting |
| [OSMU_서비스_소개서_입문자용.pdf](docs/OSMU_서비스_소개서_입문자용.pdf) | KO | Visual beginner-friendly service introduction PDF |
| [OSMU_보안_취약점_감사_보고서.md](docs/OSMU_보안_취약점_감사_보고서.md) | KO | Comprehensive A–Z security audit report (Markdown) |
| [OSMU_보안_취약점_감사_보고서.pdf](docs/OSMU_보안_취약점_감사_보고서.pdf) | KO | Printable 8-page A–Z security audit report (PDF) |
| [operations-readiness-dispatch-handoff.md](docs/operations-readiness-dispatch-handoff.md) | EN | Operations readiness workflow dispatch handoff |
| [dev-docs/document-index.md](dev-docs/document-index.md) | KO / EN | Design specs, API docs, DB design, RBAC & DR matrices |
| [infra/helm/osmu/README.md](infra/helm/osmu/README.md) | EN | Helm chart configuration and deployment reference |
| [scripts/README.md](scripts/README.md) | EN | Verification, screenshot, and readiness automation scripts |

---

## Validation & Test Commands

```powershell
# Backend tests
cd osmu-backend
.\gradlew.bat test --no-daemon

# Frontend unit tests, mock API self-test, production build & Playwright E2E
cd ..\osmu-frontend
npm.cmd run test:unit
npm.cmd run mock:api:self-test
npm.cmd run build
$env:OSMU_PLAYWRIGHT_CHANNEL = 'chrome'
npm.cmd run test:e2e

# Local stack verification
cd ..
.\scripts\verify-local.ps1
```

---

## Repository Map

```text
osmu-backend/        Spring Boot 4.1 API, Auth/RBAC, S3 SigV4 gateway, Flyway migrations
osmu-frontend/       Vue 3.5 console (Dark/Light, KO/EN), Mock API, Playwright E2E
infra/helm/osmu/     Production-oriented Helm 3 chart (PVC, CronJob, PDB, NetworkPolicy)
infra/k8s/           Plain Kubernetes manifests & examples
infra/k8s-overlays/  Dev cluster Kustomize overlays
infra/local/         Docker Compose stack & local env templates
infra/monitoring/    Prometheus alert rules & Grafana dashboard JSON
docs/                Beginner PDF, A–Z security audit (MD/PDF), assets/ (screenshots & SVGs)
dev-docs/            Architecture, API/DB specs, RBAC, backup/DR, and security docs
scripts/             Demo launcher, K8s helpers, verification & evidence scripts
.github/workflows/   30 CI/CD, E2E, security scan, signing, and evidence workflows
```

---

## Security Posture

**Verified existing controls** include `AES/GCM/NoPadding` (12-byte random IV, 128-bit tag) encryption for stored S3 secret keys, `PBKDF2WithHmacSHA256` (120,000 iterations + constant-time comparison), parameterized SQL across all repositories, XXE-hardened XML parsers (`disallow-doctype-decl=true`), zero `v-html`/`innerHTML`/`eval` sinks in the frontend, clean Git history with no committed `.env` secrets, and non-root `backend`/`frontend`/`backup` pods with `automountServiceAccountToken: false`.

Before exposing any deployment outside a trusted lab/Tailscale network, complete the **P0–P2 hardening checklist** documented in [OSMU_보안_취약점_감사_보고서.md](docs/OSMU_보안_취약점_감사_보고서.md) (TLS Ingress, `SPRING_PROFILES_ACTIVE=prod`, strong random secrets, RBAC defense-in-depth, CI input `env:` binding, Nginx security headers, NetworkPolicy/Actuator port separation, and non-root MariaDB/MinIO security contexts).

---

<div align="center">
  Built to demonstrate full-stack product engineering across S3-compatible storage APIs, modern operational UX, Kubernetes/Helm delivery, and transparent security engineering.
</div>

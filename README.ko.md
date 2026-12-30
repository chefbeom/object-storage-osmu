<div align="center">

# OSMU

**Object Storage Management Utility** — 로컬 원클릭 데모부터 쿠버네티스(PVC) 운영까지 자연스럽게 확장할 수 있는 **자체 구축형 S3 호환 프라이빗 오브젝트 스토리지 콘솔 & 운영 제어 플랫폼**입니다.

<p>
  <a href="README.md"><strong>🇺🇸 English</strong></a> &nbsp;|&nbsp; <strong>🇰🇷 한국어 (Korean)</strong>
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

## 한눈에 보기

OSMU는 MinIO 기반 오브젝트 스토리지 위에 **인증·권한(RBAC)·쿼터·수명주기·공유 정책·감사 로그·과금(Chargeback)·쿠버네티스 운영 준비도**를 통합한 엔터프라이즈 제어 플랫폼(`Spring Boot 4.1` + `MariaDB 11.4` + `Vue 3.5`)입니다. MinIO 루트 계정을 직접 배포하는 대신, 사용자·개발자·조직관리자·감사자 역할에 맞는 콘솔과 버킷 단위 Access Key를 제공합니다.

| 역할 | 주요 메뉴 | 핵심 업무 |
| :--- | :--- | :--- |
| **USER / Developer** | Quick Start · Storage · Objects · Developer | 버킷 생성, 범위 제한 S3 Access Key 발급, 파일 업로드/공유, AWS CLI·SDK 코드 연동 |
| **ORG_ADMIN** | Admin (조직 범위) · Storage · Objects | 소속 조직 사용자·팀 관리, 조직별 사용량 및 과금 알림 조회 |
| **ADMIN** | Dashboard · Admin · Audit | 스토리지 등급/레이아웃 승인, 쿼터·수명주기·공유 정책 설정, 운영 준비도·백업/DR 점검 |
| **AUDITOR** | Dashboard · Audit | 감사 로그 조회, CSV 내보내기, 백업 상태 및 보안 현황 읽기 전용 감사 |

---

## 화면 미리보기 (UI/UX 리뉴얼 반영)

> **CloudXDR 다크 옵시디언** 기본 테마를 적용하고, **다크/라이트 즉시 전환**, **한국어/영어(i18n) 토글**, 아이콘+한글 역할 힌트가 붙은 좌측 고정 사이드바, 상단 브레드크럼 유틸리티 바, KPI 카드, 번호형 워크스페이스 탭(`01`, `02`, ...)으로 직관성을 크게 높였습니다.

### 운영 대시보드 (다크 기본 · 라이트 모드)
<p align="center">
  <img src="docs/assets/portfolio-dashboard.png" alt="OSMU 대시보드 다크 옵시디언 테마" width="49%" />
  <img src="docs/assets/portfolio-dashboard-light.png" alt="OSMU 대시보드 라이트 테마" width="49%" />
</p>

### 빠른 시작(Quick Start) · 스토리지 관리(Storage)
<p align="center">
  <img src="docs/assets/portfolio-quick-start.png" alt="OSMU 3단계 빠른 시작 화면" width="49%" />
  <img src="docs/assets/portfolio-storage.png" alt="OSMU 버킷 관리 및 KPI·단계바 화면" width="49%" />
</p>

### 버킷 디렉터리별 저장소 시각화 (Directory Storage Visualization)
<p align="center">
  <img src="docs/assets/portfolio-directory-viz.png" alt="OSMU 버킷 디렉터리별 저장소 시각화 트리 탐색 및 인스펙터 화면" width="88%" />
</p>

### 파일 탐색기(Objects) · 개발자 S3 콘솔(Developer)
<p align="center">
  <img src="docs/assets/portfolio-objects.png" alt="OSMU 오브젝트 탐색기 화면" width="49%" />
  <img src="docs/assets/portfolio-developer.png" alt="OSMU 개발자 S3 연동 워크스페이스" width="49%" />
</p>

### 관리자 워크스페이스(Admin) · 내장 문서(Dev-Docs)
<p align="center">
  <img src="docs/assets/portfolio-admin.png" alt="OSMU 관리자 승인 큐 및 보안 정책 화면" width="49%" />
  <img src="docs/assets/portfolio-dev-docs.png" alt="OSMU 내장 개발/운영 문서 포털" width="49%" />
</p>

<details>
  <summary><strong>로그인 화면 미리보기 (관리자 / 개발자 모드 선택)</strong></summary>
  <p align="center">
    <img src="docs/assets/portfolio-login.png" alt="OSMU 로그인 화면" width="76%" />
  </p>
</details>

| 화면 | 핵심 구성 및 사용자 가치 |
| :--- | :--- |
| **Dashboard** | 스토리지 용량 링 차트, 데이터 입출력 추이, Backend/Storage/Database 상태 배지, 위젯 편집, 상세 운영 준비도 펼침 뷰 |
| **Quick Start** | `01 저장소 만들기 → 02 Access Key 발급 → 03 바로 사용하기` 3단계 가이드 및 `aws s3 cp` 예제 자동 생성 |
| **Storage** | 4카드 KPI 스트립, 3단계 사용 순서바, 버킷 생성/동기화/삭제, 스토리지 등급(`Performance`/`Standard`/`Durable`) 요청, **디렉터리별 저장소 시각화** |
| **Objects** | **디렉터리별 저장소 시각화**(경로 양방향 연동), Prefix 폴더 탐색, 검색·태그 필터, Active/Trash 복구, 멀티파트 일시정지/재개, Presigned URL, 버전 관리, 비밀번호/IP 제한 공유 링크 |
| **Developer** | 번호형 탭(`01`–`04`)으로 S3 엔드포인트·체크리스트, Access Key 회전/정리, SDK·CLI 예제, 클라이언트 호환성 확인 |
| **Admin** | 번호형 탭(`01`–`06`)으로 운영 승인 큐, 접근 제어, 정책(수명주기·쿼터·공유), 스토리지 레이아웃(RAID/JBOD), 과금, 조직·사용자 관리 |
| **Dev-Docs** | 역할별 필터, 시스템 요청 흐름도, 권한 매트릭스, AI 컨텍스트 복사를 제공하는 내장 운영 안내서 |

---

## 시스템 아키텍처

<p align="center">
  <img src="docs/assets/osmu-architecture.svg" alt="OSMU 전체 시스템 아키텍처" width="100%" />
</p>

```mermaid
flowchart LR
    U["웹 사용자 / S3 SDK / CI"] --> I["Ingress-Nginx"]
    I --> F["Vue 3.5 콘솔 (Nginx)"]
    I --> B["Spring Boot 4.1 API · S3 게이트웨이"]
    B --> DB[("MariaDB 11.4\n인증 · 정책 · 과금 · 감사")]
    B --> S["MinIO 오브젝트 스토어\n버킷 · 파일 · 버전"]
    S --> P["Docker 볼륨 / Kubernetes PVC\nRAID · JBOD 프로파일"]
```

| 계층 | 주요 기술 | 역할 |
| :--- | :--- | :--- |
| **Console UI** | Vue 3.5, Vue Router 5, Vite 8, Nginx | 다크/라이트 테마, 한/영 전환, 역할별 지연 로딩(Lazy Chunk) 워크스페이스, 내장 Dev-Docs |
| **Control Plane & S3 API** | Java 17, Spring Boot 4.1, MinIO SDK 8.6 | JWT/Refresh 회전, LDAP/OIDC 어댑터, RBAC, SigV4 S3 API, 정책, 과금(Chargeback), 감사 로그 |
| **Metadata DB** | MariaDB 11.4, Flyway (66+ 마이그레이션) | 사용자·조직·팀, 암호화된 Access Key, 공유 링크, 수명주기 규칙, 과금, 감사 이력 |
| **Object Storage** | MinIO (`S3` 호환) + `mc` CLI | 버킷·오브젝트 영속화, 멀티파트 업로드, 태깅, Lifecycle XML, IAM 정책 프로비저닝 |
| **Delivery & Ops** | Docker Compose, Kubernetes, Helm 3, GitHub Actions | 로컬 원클릭 데모, PVC/PDB/NetworkPolicy/CronJob 포함 Helm 차트, CI 자동 검증 |

---

## 쿠버네티스 & CI/CD 배포 구조

<p align="center">
  <img src="docs/assets/osmu-k8s-topology.svg" alt="OSMU 쿠버네티스 Helm 및 CI/CD 배포 토폴로지" width="100%" />
</p>

---

## 핵심 기능 요약

- **버킷 디렉터리별 저장소 시각화**: 백엔드 `GET /api/buckets/{bucketName}/directory-tree` 집계 API(최대 `10,000`개 객체 스캔, 버킷 읽기 권한 검증)를 기반으로 **Storage** 및 **Objects** 화면에서 3가지 모드를 제공합니다 — **트리 탐색 + Directory Inspector**(펼치기/접기, 검색, 용량순 상위 10개 파일 미리보기, Objects 원클릭 이동), **용량 블록 맵(Treemap)**(비중 기반 폴더 블록), **유형 · 폴더 분포**(미디어·이미지·데이터·문서·압축·기타 6개 카테고리).
- **S3 호환 오브젝트 워크플로**: Path-style & Virtual-hosted-style(`/api/s3`), AWS SigV4 서명 검증, Presigned GET/PUT URL, 대용량 멀티파트 일시정지/재개, 오브젝트 버전 관리, 휴지통(Trash)/복원, 태깅, Lifecycle XML, 비밀번호·IP CIDR 제한 공유 링크
- **엔터프라이즈 인증 · 권한(RBAC)**: JWT + Refresh Token 회전, LDAP 로그인 어댑터, OIDC 인가/JIT 프로비저닝 기반, 4단계 역할(`ADMIN`, `ORG_ADMIN`, `AUDITOR`, `USER`), 조직·팀별 버킷 권한, 버킷 범위 제한 Access Key 발급/회전/일괄 비활성화
- **스토리지 거버넌스 · FinOps**: 스토리지 등급과 RAID 0–10 / JBOD 레이아웃 계획 시뮬레이션, 용량 확장 요청/매니페스트/드라이런 워크플로, 쿼터 정책, 데이터 입출력 롤업 모니터링, Chargeback 단가·청구서·임계치 알림
- **운영 준비도 · 백업/DR**: 구조화된 운영 준비도 점검 패널, `mariadb-dump` + `mc mirror` 백업 CronJob, Prometheus 메트릭, 감사 로그 및 CSV 내보내기, 30개 GitHub Actions 워크플로
- **모던 콘솔 UX**: CloudXDR 다크 옵시디언 기본 + 라이트 모드(`osmu.ui.theme.v1`), 한/영 i18n, 번호형 세그먼트 탭, 모바일(`390x844`) 반응형 레이아웃 지원

---

## 빠른 시작 (Quick Start)

### 방법 A. 로컬 원클릭 포트폴리오 데모

**사전 준비**: Docker Desktop 실행 + Windows PowerShell / CMD

```powershell
.\run-demo.cmd
```

기본 포트가 사용 중이면 빈 포트를 자동 선택해 **MariaDB · MinIO · Backend · Frontend**를 모두 기동하고 시드 데이터까지 생성한 뒤 접속 주소와 테스트 계정을 출력합니다. 생성된 설정은 `infra/local/.env.portfolio`에 저장되며 Git에서 제외됩니다.

| 서비스 | 기본 주소 |
| :--- | :--- |
| **웹 콘솔** | `http://localhost:5173` |
| **REST / S3 API** | `http://localhost:8080/api` |
| **MinIO S3 API** | `http://localhost:9000` |
| **MinIO 콘솔** | `http://localhost:9001` |

```powershell
.\run-demo.cmd Status    # 컨테이너 및 포트 상태 확인
.\run-demo.cmd Stop      # 데모 중지
.\run-demo.cmd Reset     # 볼륨 초기화 후 재기동
.\run-demo.cmd -Verify   # 자동 스모크 검증
```

> 상세 데모 진행 가이드: [PORTFOLIO_DEMO.md](PORTFOLIO_DEMO.md)

### 방법 B. 쿠버네티스 배포 (Helm 3)

**사전 준비**: 기본 `StorageClass`(`local-path`, Longhorn, 클라우드 CSI 등), `ingress-nginx` 컨트롤러, `helm` v3

```bash
# 1) 프론트엔드는 반드시 Ingress 상대 경로(/api)로 빌드
cd osmu-frontend
VITE_API_BASE_URL=/api npm run build

# 2) Helm 차트로 배포 (infra/helm/osmu)
#    osmu-secret 은 openssl rand 등으로 생성한 고엔트로피 값으로 먼저 등록하세요.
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

> 외부 접속 시에는 공유기 포트포워딩 대신 **Tailscale** 같은 사설 VPN 내부에서 Ingress NodePort(`:30698` / TLS `:32301`)로 접속하는 구성을 권장합니다. 상세 차트 옵션: [infra/helm/osmu/README.md](infra/helm/osmu/README.md)

---

## 주요 문서 및 보고서

| 문서 | 언어 | 설명 |
| :--- | :---: | :--- |
| [README.md](README.md) | EN | 영문 README (동일한 시각 자료 및 구성) |
| [PORTFOLIO_DEMO.md](PORTFOLIO_DEMO.md) | KO / EN | 로컬 데모 시연 스크립트 및 운영 가이드 |
| [OSMU_서비스_소개서_입문자용.pdf](docs/OSMU_서비스_소개서_입문자용.pdf) | KO | 처음 보는 사람도 이해하는 시각적 입문 PDF |
| [OSMU_보안_취약점_감사_보고서.md](docs/OSMU_보안_취약점_감사_보고서.md) | KO | 프로젝트 전체(A–Z) 보안 취약점 감사 보고서 (Markdown) |
| [OSMU_보안_취약점_감사_보고서.pdf](docs/OSMU_보안_취약점_감사_보고서.pdf) | KO | 인쇄/공유용 A–Z 보안 취약점 감사 보고서 (PDF, 8p) |
| [operations-readiness-dispatch-handoff.md](docs/operations-readiness-dispatch-handoff.md) | EN | 운영 준비도 워크플로 디스패치 핸드오프 문서 |
| [dev-docs/document-index.md](dev-docs/document-index.md) | KO / EN | 아키텍처, API/DB 설계, RBAC, 백업/DR 문서 색인 |
| [infra/helm/osmu/README.md](infra/helm/osmu/README.md) | EN | Helm 차트 설정 및 배포 레퍼런스 |
| [scripts/README.md](scripts/README.md) | EN | 검증·스크린샷·운영 보조 스크립트 안내 |

---

## 테스트 및 검증 명령어

```powershell
# 백엔드 테스트
cd osmu-backend
.\gradlew.bat test --no-daemon

# 프론트엔드 단위 테스트, Mock API 자가 검증, 빌드 및 Playwright E2E
cd ..\osmu-frontend
npm.cmd run test:unit
npm.cmd run mock:api:self-test
npm.cmd run build
$env:OSMU_PLAYWRIGHT_CHANNEL = 'chrome'
npm.cmd run test:e2e

# 로컬 통합 검증
cd ..
.\scripts\verify-local.ps1
```

---

## 저장소 구조

```text
osmu-backend/        Spring Boot 4.1 API, Auth/RBAC, S3 SigV4 게이트웨이, Flyway 마이그레이션
osmu-frontend/       Vue 3.5 콘솔 (다크/라이트, 한/영), Mock API, Playwright E2E
infra/helm/osmu/     운영 지향 Helm 3 차트 (PVC, CronJob, PDB, NetworkPolicy)
infra/k8s/           기본 Kubernetes 매니페스트 및 예제
infra/k8s-overlays/  개발 클러스터용 Kustomize 오버레이
infra/local/         Docker Compose 로컬 환경 및 템플릿
infra/monitoring/    Prometheus 알림 규칙 및 Grafana 대시보드 JSON
docs/                입문자 소개서 PDF, A–Z 보안 감사 보고서(MD/PDF), assets/ (스크린샷·SVG)
dev-docs/            아키텍처, API/DB 명세, RBAC, 백업/DR, 보안 설계 문서
scripts/             데모 실행기, K8s 보조, 검증 및 스크린샷 자동화 스크립트
.github/workflows/   30개 CI/CD, E2E, 보안 스캔, 이미지 서명, 증적 워크플로
```

---

## 보안 현황

**현재 검증된 보안 강점**: S3 Secret Key 저장 시 `AES/GCM/NoPadding`(랜덤 12B IV, 128-bit Tag) 암호화, 사용자 비밀번호 `PBKDF2WithHmacSHA256`(120,000회 + 상수 시간 비교), 전 SQL `?` 바인딩 및 XML 파서 3곳 XXE 완전 차단(`disallow-doctype-decl=true`), 프론트 `v-html`/`innerHTML`/`eval` **0건**, Git 이력 내 `.env` 유출 0건, 앱/백업 파드 비루트(`runAsNonRoot`) 및 `automountServiceAccountToken: false` 적용.

실운영 환경에 배포하기 전에는 [OSMU_보안_취약점_감사_보고서.md](docs/OSMU_보안_취약점_감사_보고서.md)에 정리된 **P0~P2 하드닝 체크리스트**(Ingress TLS, `SPRING_PROFILES_ACTIVE=prod`, 고엔트로피 시크릿, RBAC 이중 검증, CI 입력 `env:` 분리, Nginx 보안 헤더, NetworkPolicy/Actuator 포트 분리, MariaDB/MinIO 비루트 실행)를 반드시 적용하세요.

---

<div align="center">
  S3 호환 스토리지 API, 현대적인 운영 UX, 쿠버네티스/Helm 배포, 그리고 투명한 보안 엔지니어링을 통합적으로 보여주는 풀스택 프로젝트입니다.
</div>

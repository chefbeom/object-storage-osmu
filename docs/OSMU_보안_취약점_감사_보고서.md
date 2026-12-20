# OSMU (Object Storage Management Utility) A–Z 보안 취약점 감사 보고서

> [!IMPORTANT]
> 본 보고서는 OSMU 프로젝트의 **Backend · Frontend · Nginx · Docker · Kubernetes/Helm · 실배포 번들 · GitHub Actions CI/CD** 전 영역을 대상으로 정적 소스 코드 및 인프라 설정을 전수 점검한 **방어 중심(Defensive) 보안 감사 결과**입니다. 실제 운영 클러스터 시크릿 값은 마스킹(`****`) 처리되었으며, 공격 페이로드나 악용 코드는 포함하지 않았습니다.

---

## 1. 문서 개요 및 감사 범위 (Executive Overview & Audit Scope)

| 항목 | 세부 내용 |
| :--- | :--- |
| **감사 기준일** | 2026-12-17 |
| **대상 시스템** | OSMU (Private S3-Compatible Object Storage & Enterprise Control Plane) |
| **Backend** | `osmu-backend` (Spring Boot 4.1.0, Java 17, Flyway + MariaDB 11.4, MinIO SDK `8.6.0` + `mc` CLI) |
| **Frontend & Edge** | `osmu-frontend` (Vue 3.5.38, Vite, Nginx), `nginx.conf`, K8s Ingress-Nginx |
| **Infra & Live Bundle** | `infra/helm/osmu`, `infra/k8s`, `infra/k8s-overlays/osmu-dev`, `infra/local`, `.osmu-run/k8s-deploy-bundle` |
| **CI/CD & Supply Chain** | `.github/workflows/*.yml` (30개 워크플로), `Dockerfile` (Backend/Frontend/Bundle) |
| **분류 기준** | CWE, OWASP Top 10 (2021), CIS Kubernetes Benchmark 기반 심각도 산정 (총 **21건** 식별) |

### 1.1 심각도별 식별 현황

| 심각도 | 건수 | 핵심 위험 요약 |
| :--- | :---: | :--- |
| **Critical** | **4건** | 평문 HTTP NodePort 노출 및 약한 기본 시크릿(`CRIT-01`), K8s/Helm `local` 프로필 고정(`CRIT-02`), 원시 URI 기반 RBAC 검증 및 13개 Admin 컨트롤러 내부 검증 누락(`CRIT-03`), GitHub Actions `${{ inputs.* }}` 명령 주입(`CRIT-04`) |
| **High** | **6건** | 인증/공유링크 Rate Limit 부재 및 단일 SHA-256(`HIGH-01`), OS 프로세스 시크릿 인자 노출 및 평문 백업(`HIGH-02`), MariaDB/MinIO `root` 실행(`HIGH-03`), NetworkPolicy 사각지대 및 `/actuator/prometheus` 노출(`HIGH-04`), 프론트 동적 `:href` 미검증 및 Web Storage 토큰(`HIGH-05`), Nginx 보안 헤더 전무(`HIGH-06`) |
| **Medium** | **7건** | `X-Forwarded-For` 스푸핑(`MED-01`), 웹훅 SSRF DNS 미해석(`MED-02`), OIDC 인메모리 `state` DoS/CSRF(`MED-03`), CSV 수식 주입(`MED-04`), 비밀번호 변경 API 부재 및 로그아웃 Access Token 잔류(`MED-05`), S3 평문 시크릿 헤더 및 Ingress 버퍼링(`MED-06`), CI/CD 바이너리·태그 공급망 검증 미흡(`MED-07`) |
| **Low / Hardening** | **4건** | `readOnlyRootFilesystem` 미적용(`LOW-01`), `osmu-dev` `hostPath` 및 기본 RBAC 배포(`LOW-02`), 프론트 세션 잔류 및 백슬래시 리다이렉트(`LOW-03`), 로컬 Docker 바인딩 및 빌드 하드닝(`LOW-04`) |

```mermaid
xychart-beta
    title "영역별 보안 취약점 분포 (총 21건)"
    x-axis ["Backend API/Auth", "Frontend/Nginx", "K8s/Helm/Secret", "CI/CD Supply Chain"]
    y-axis "식별 건수" 0 --> 10
    bar [7, 5, 7, 2]
```

### 1.2 시스템 위협 경계 (Threat Boundary Architecture)

```mermaid
flowchart LR
    U["사용자 / S3 클라이언트"] -->|"HTTP NodePort :30698 (CRIT-01 평문)"| ING["Ingress-Nginx"]
    ING -->|"정적 콘솔 (HIGH-06 보안헤더 누락)"| FE["osmu-frontend Nginx"]
    ING -->|"/api 및 /api/s3 (MED-01 IP헤더 / MED-06 220m 제한)"| BE["osmu-backend :8080"]
    CL["클러스터 내부 파드"] -->|"NetworkPolicy 미차단 (HIGH-04)"| ACT["/actuator/prometheus"]
    BE -->|"SQL ? 바인딩 (안전)"| DB["MariaDB :3306 (HIGH-03 root실행)"]
    BE -->|"CLI 시크릿 인자 (HIGH-02)"| MC["mc / ProcessBuilder"]
    MC --> MIN["MinIO :9000/:9001 (HIGH-03 root실행)"]
    BK["Backup CronJob (HIGH-02 평문백업)"] --> DB
    BK --> MIN
    GH["GitHub Actions 8개 (CRIT-04 inputs 주입)"] -->|"Push (MED-07)"| REG["Container Registry"]
    REG -->|"Pull"| K8S["K8s Worker 01~04"]
```

---

## 2. A–Z 도메인별 점검 매핑 (Domain Coverage Matrix)

| 코드 | 보안 영역 | 주요 점검 파일 | 식별 취약점 ID | 양호 통제 |
| :---: | :--- | :--- | :--- | :--- |
| **A** | 전송 계층 · 실배포 시크릿 | `02-deploy-helm.sh`, `values.yaml`, `osmu-dev/kustomization.yaml` | `CRIT-01`, `CRIT-02` | Git 이력 `.env` 유출 0건, Helm `secrets.create: false` |
| **B** | 인증 · 세션 · 비밀번호 · OIDC/LDAP | `AuthController.java`, `JwtTokenService.java`, `OidcAuthorizationService.java`, `UserController.java` | `HIGH-01`, `MED-03`, `MED-05` | PBKDF2 12만회, JNDI `{0}` 바인딩, JWT `alg=HS256` 고정 |
| **C** | 인가 · RBAC · IP 신뢰 경계 | `JwtAuthInterceptor.java`, `AdminRbacPolicy.java`, `Admin*Controller.java`, `AuditLogService.java` | `CRIT-03`, `MED-01` | `AdminRbacPolicy` 메서드/경로 화이트리스트 구조 |
| **D** | 스토리지 · 공유링크 · SSRF · OS 실행 | `ObjectShareLinkService.java`, `WebhookEndpointPolicy.java`, `MinioS3AccessPolicyProvisioner.java` | `HIGH-01`, `HIGH-02`, `MED-02`, `MED-04`, `MED-06` | `AES-256-GCM` 암호화, 전 XML 파서 XXE 완벽 차단 |
| **E** | 프론트엔드 · 브라우저 · Nginx | `ReadinessWorkflowPanel.vue`, `stores/auth.js`, `nginx.conf` | `HIGH-05`, `HIGH-06`, `MED-04`, `LOW-03` | `v-html`/`innerHTML`/`eval` 0건, 소스맵 미노출 |
| **F** | 쿠버네티스 파드 · NetworkPolicy · 백업 | `mariadb.yaml`, `minio.yaml`, `networkpolicy.yaml`, `backup.yaml`, `storage-expansion-rbac.yaml` | `HIGH-02`, `HIGH-03`, `HIGH-04`, `LOW-01`, `LOW-02` | 앱/백업 파드 `runAsNonRoot` 및 `automountServiceAccountToken: false` |
| **G** | CI/CD · Docker 공급망 | `.github/workflows/*.yml`, `Dockerfile`, `docker-compose.yml` | `CRIT-04`, `MED-07`, `LOW-04` | 30개 워크플로 `permissions:` 명시, `manual-*.yml` `env:` 바인딩 |

---

## 3. CRITICAL 취약점 상세 분석 및 패치 명세 (4건)

> [!CAUTION]
> **Critical 등급 4건**은 네트워크 스니핑·기본 자격 증명·관리자 권한 우회·CI/CD 원격 명령 실행을 통해 전체 클러스터와 저장된 오브젝트 제어권을 즉시 상실할 수 있는 최우선 조치 대상입니다.

### [CRIT-01] 실배포 K8s 번들 및 개발 오버레이의 평문 HTTP NodePort 노출 + 약한 기본 시크릿
- **관련 분류**: `CWE-319` (Cleartext Transmission), `CWE-798` (Hardcoded Credentials), `CWE-214` (CLI Secret Exposure) / OWASP A02, A05
- **영향 위치**:
  - `.osmu-run/k8s-deploy-bundle/02-deploy-helm.sh:6-49`
  - `infra/k8s-overlays/osmu-dev/kustomization.yaml:149-159`
  - `scripts/deploy-osmu-dev-k8s.ps1:55-70`
- **원인 및 메커니즘**:
  1. 기본 Helm 차트(`infra/helm/osmu/values.yaml:235-242`)와 `infra/k8s/ingress.yaml:9-17`은 TLS(`secretName: osmu-tls`, `ssl-redirect: "true"`)를 기본값으로 두었으나, 실배포 스크립트 `02-deploy-helm.sh`가 `--set "ingress.tls=null"`, `ssl-redirect="false"`로 덮어써 **평문 HTTP NodePort(`:30698`, `:30080`)** 로 콘솔·API·S3 엔드포인트를 노출합니다.
  2. `02-deploy-helm.sh`는 `OSMU_ADMIN_PASSWORD=password`(표준 출력 로그에도 출력) 및 예측 가능한 테스트 문자열 패턴(`osmu-db-pass-****`, `osmu-minio-pass-****`, `osmu-test-jwt-secret-key-****`, `osmu-test-access-key-enc-secret-****`)을 사용하고 `backup.enabled=false`로 배포합니다.
  3. 8개 시크릿 모두 `kubectl create secret generic --from-literal=...` CLI 인자로 전달되어 배포 호스트의 프로세스 목록(`/proc/<pid>/cmdline`)과 셸 이력에 남습니다.
- **영향**:
  - 동일 망 스니핑만으로 관리자 로그인 비밀번호, `Authorization: Bearer` JWT, 신규 발급 S3 Secret Key, SigV4 서명 요청, 파일 본문이 평문 탈취됩니다.
  - 예측 가능한 JWT 서명 키 및 암호화 키가 추정되면 **임의 관리자 JWT 오프라인 위조** 및 **DB 내 모든 테넌트 S3 Secret Key 복호화**가 가능합니다.
- **권장 조치**:
```bash
# 1) 고엔트로피 시크릿 생성 및 표준입력(stdin) 기반 Secret 적용 (CLI 인자 노출 차단)
cat <<EOF | kubectl -n osmu apply -f -
apiVersion: v1
kind: Secret
metadata:
  name: osmu-secret
type: Opaque
stringData:
  MARIADB_USER: "osmu"
  MARIADB_PASSWORD: "$(openssl rand -base64 32)"
  MARIADB_ROOT_PASSWORD: "$(openssl rand -base64 32)"
  MINIO_ROOT_USER: "osmuadmin"
  MINIO_ROOT_PASSWORD: "$(openssl rand -base64 32)"
  OSMU_ADMIN_PASSWORD: "$(openssl rand -base64 24)"
  OSMU_JWT_SECRET: "$(openssl rand -base64 48)"
  OSMU_ACCESS_KEY_SECRET_ENCRYPTION_KEY: "$(openssl rand -base64 32)"
EOF

# 2) Ingress TLS 유지 + 백업 활성화로 배포
helm upgrade --install osmu ./chart -n osmu --set backup.enabled=true
```

---

### [CRIT-02] Helm 및 K8s 매니페스트의 `SPRING_PROFILES_ACTIVE=local` 고정 (보안 가드레일 무력화)
- **관련 분류**: `CWE-1188` (Insecure Default Initialization), `CWE-798` / OWASP A05
- **영향 위치**:
  - `infra/helm/osmu/values.yaml:7` (`springProfilesActive: local`)
  - `infra/helm/osmu/templates/configmap.yaml:10` & `infra/k8s/configmap.yaml:11`
  - `osmu-backend/src/main/resources/application-local.yaml:13-25` vs `application.yaml:29-42`
  - `infra/helm/osmu/templates/secret.yaml:10-18`
- **원인 및 메커니즘**:
  - 백엔드 기본 설정(`application.yaml:29-42`)과 `BootstrapAdminProperties.java:65-70`은 `allow-default-credentials=false`, 시크릿 기본값 `""`(Fail-Closed)로 설계되어 있습니다.
  - 그러나 Helm과 K8s ConfigMap이 `SPRING_PROFILES_ACTIVE=local`을 기본 주입하므로 쿠버네티스 기동 시에도 `application-local.yaml:15-25`가 로드되어 `allow-default-credentials: true` 및 공개 저장소 문자열(`local-dev-jwt-secret-change-me-32-chars` 등) 폴백이 활성화됩니다. 또한 Helm `values.yaml`의 `change-me*` 플레이스홀더에 대한 템플릿 검증(`fail`)이 없습니다.
- **영향**: 환경 변수 누락 또는 오배포 시 애플리케이션이 실패(Fail-Closed)하지 않고 Git 저장소에 공개된 기본 시크릿과 `admin/password` 계정으로 부팅(Fail-Open)됩니다.
- **권장 조치**:
```yaml
# infra/helm/osmu/values.yaml & infra/k8s/configmap.yaml
config:
  springProfilesActive: prod
```
```yaml
# infra/helm/osmu/templates/secret.yaml (secrets.create=true 시 기본값 거부)
{{- if hasPrefix "change-me" .Values.secrets.values.jwtSecret }}
  {{- fail "secrets.values.jwtSecret must not use default placeholder" }}
{{- end }}
```

---

### [CRIT-03] `JwtAuthInterceptor`의 원시 `getRequestURI()` 비교 및 13개 Admin 컨트롤러 내부 검증 부재
- **관련 분류**: `CWE-285` (Improper Authorization), `CWE-647` (Non-Canonical URL Path Filtering), `CWE-862` / OWASP A01
- **영향 위치**:
  - `osmu-backend/src/main/java/com/example/osmu/auth/JwtAuthInterceptor.java:32-50, 114-116`
  - `osmu-backend/src/main/java/com/example/osmu/auth/AdminRbacPolicy.java:49-63`
  - 내부 역할 검증이 없는 주요 컨트롤러: `AdminController.java`, `AdminAuditController.java`, `AdminQuotaPolicyController.java`, `AdminObjectSharePolicyController.java`, `AdminBillingController.java` 등 13개
- **원인 및 메커니즘**:
  - Spring Security(`SecurityFilterChain` + `StrictHttpFirewall`)를 사용하지 않고 단일 커스텀 `HandlerInterceptor`에서 정규화되지 않은 `request.getRequestURI()` 원시 문자열로 `isPublicPath()`, `isAdminPath()`(`/api/admin/` prefix), `AdminRbacPolicy` 정규식을 평가합니다.
  - 반면 Spring MVC 컨트롤러 매핑은 컨텍스트 경로, 행렬 변수(`;`), 다중 슬래시 등 정규화 규칙을 거쳐 매칭됩니다. 17개 `Admin*Controller` 중 4개와 `AdminStorageExpansionController`(서비스단 `requireAdmin`)를 제외한 **13개 컨트롤러·서비스 내부에 역할 검증이 전혀 없어** 인터셉터 경로 판별에 오차가 생기면 즉시 권한 상승이 발생합니다.
- **영향**: 일반 `USER`·`ORG_ADMIN`·`AUDITOR`가 경로 정규화 불일치나 신규 매핑 누락 시 감사 로그 열람/추출, 전역 쿼터 정책 변경, 공유 링크 보안 정책 완화, 과금 요율 조작 등에 도달할 수 있습니다.
- **권장 조치**:
  1. `Spring Security` 도입 또는 인터셉터 앞단 서블릿 필터에서 경로 내 `;`, `//`, `..`, `%2f` 비정규 문자를 즉시 `400/403` 차단하고 `ServletRequestPathUtils.getCachedPathValue(request)` 기준으로 검증합니다.
  2. 모든 `Admin*Controller`에 클래스/메서드 수준의 `authContext.requireAdmin(...)` / `@PreAuthorize` 이중 방어를 의무화합니다.

---

### [CRIT-04] GitHub Actions 8개 워크플로의 `${{ inputs.* }}` 인라인 셸 명령 주입
- **관련 분류**: `CWE-78` (OS Command Injection), `CWE-20` / OWASP A03
- **영향 위치**:
  - `.github/workflows/image-publish-sign-ci.yml:65-129` (`packages: write`, `id-token: write` 보유)
  - `.github/workflows/enterprise-auth-smoke-ci.yml:65-127`
  - `.github/workflows/iam-rbac-finalizer-ci.yml:61-111`
  - `.github/workflows/kubernetes-dr-finalizer-ci.yml:144-305`
  - `.github/workflows/kubernetes-ha-dr-readiness-ci.yml:42-71`
  - `.github/workflows/kubernetes-operations-report-sync-ci.yml:65-227`
  - `.github/workflows/operations-readiness-finalizer-ci.yml:267-355`
  - `.github/workflows/storage-expansion-finalizer-ci.yml:107-193`
- **원인 및 메커니즘**: 동일 저장소의 15개 `manual-*.yml` 워크플로는 입력값을 `env:` 블록으로 안전하게 전달하는 반면, 위 8개 `workflow_dispatch` 워크플로는 `bash`/`pwsh`의 `run:` 블록 내부에 `` `${{ inputs.version }}` ``, `` `${{ inputs.namespace }}` `` 등을 직접 문자열 치환합니다. GitHub Actions는 셸 실행 전 표현식을 치환하므로 메타문자가 곧바로 명령어로 해석됩니다.
- **영향**: 워크플로 실행 권한 계정/토큰 탈취 시 `ghcr.io` 배포 이미지에 변조 코드를 심고 저장소 OIDC 서명을 발급하거나, 러너 환경의 `OSMU_KUBECONFIG_BASE64`, `OSMU_ADMIN_PASSWORD`, LDAP/OIDC 시크릿을 탈취할 수 있습니다.
- **권장 조치**:
```yaml
- name: Build backend image
  env:
    INPUT_VERSION: ${{ inputs.version }}
  run: |
    if [[ ! "$INPUT_VERSION" =~ ^[v0-9A-Za-z._-]+$ ]]; then
      echo "Invalid version tag" >&2
      exit 1
    fi
    docker build -t "$BACKEND_IMAGE:$INPUT_VERSION" ./osmu-backend
```

---

## 4. HIGH 취약점 상세 분석 및 패치 명세 (6건)

### [HIGH-01] 인증·공유링크 브루트포스 방어 부재, 타이밍 계정 열거, 공유링크 단일 SHA-256 및 실패 감사 누락
- **관련 분류**: `CWE-307`, `CWE-916`, `CWE-208`, `CWE-778` / OWASP A07, A09
- **영향 위치**: `AuthController.java:56-97`, `ObjectShareLinkService.java:170-182`, `ObjectShareLinkPublicController.java:44-54`
- **원인 및 메커니즘**:
  1. `/api/auth/login`, `/api/auth/ldap/login`, `/api/public/share-links/{token}`에 **요청 속도 제한(Rate Limit) 및 실패 계정 잠금**이 없습니다.
  2. 로그인 시 미존재 `loginId`는 `passwordService.matches()`(PBKDF2 120,000회)를 건너뛰고 즉시 예외를 반환하여 응답 시간 차이로 유효 계정을 식별할 수 있습니다.
  3. 공유 링크 비밀번호는 PBKDF2 대신 단일 `sha256(tokenHash + ":" + password)`와 일반 `String.equals()`를 사용하며, 비밀번호/IP 검증 실패 시 예외가 먼저 발생해 컨트롤러의 `auditLogService.record(...)`가 호출되지 않습니다.
- **권장 조치**: IP+계정 기준 슬라이딩 윈도우 Rate Limit, 미존재 계정에 대한 더미 `PBKDF2` 수행, 공유 링크 비밀번호 `PasswordService`(PBKDF2 + `MessageDigest.isEqual`) 적용 및 `try/catch` 실패 감사 로그 기록.

### [HIGH-02] OS 프로세스(`mc`, `mariadb-dump`) 시크릿 CLI 인자 노출 및 평문 백업 저장
- **관련 분류**: `CWE-214`, `CWE-312` / OWASP A02, A04
- **영향 위치**: `MinioS3AccessPolicyProvisioner.java:65-81, 125-127`, `infra/helm/osmu/templates/backup.yaml:69-75, 148-150`
- **원인 및 메커니즘**: 백엔드 `mc` 실행과 백업 CronJob(`mariadb-dump`, `mc alias set`)이 루트/사용자 시크릿을 CLI 위치 인자로 전달해 워커 노드 `/proc/<pid>/cmdline`에 평문 노출되며, 백업 결과(`metadata.sql`, `mc mirror`)가 암호화 없이 PVC에 저장되고 루트 MinIO 계정을 공용 사용합니다.
- **권장 조치**: `ProcessBuilder.environment()`의 `MC_HOST_<alias>`, 메모리 `emptyDir`(`/run/secrets`) 기반 `0600` `--defaults-extra-file`, 백업 스트림 `age`/`gpg` 공개키 암호화, 백업 전용 읽기 권한 MinIO 계정 분리.

### [HIGH-03] MariaDB 및 MinIO StatefulSet의 `securityContext` 누락 (`root` UID 0 실행)
- **관련 분류**: `CWE-250` / CIS Kubernetes 5.2.6
- **영향 위치**: `infra/helm/osmu/templates/mariadb.yaml:40-92`, `infra/helm/osmu/templates/minio.yaml:79-125`
- **원인 및 메커니즘**: `backend`, `frontend`, `backup`과 달리 `mariadb`, `minio`에는 `securityContext`가 없어 컨테이너 내부 `root(UID 0)` 권한으로 실행됩니다.
- **권장 조치**: MariaDB(`999`) 및 MinIO(`10001`)에 `runAsNonRoot: true`, `allowPrivilegeEscalation: false`, `capabilities.drop: [ALL]`, `seccompProfile.type: RuntimeDefault` 적용.

### [HIGH-04] 쿠버네티스 `NetworkPolicy` 사각지대 및 무인증 `/actuator/prometheus` 노출
- **관련 분류**: `CWE-284`, `CWE-200` / CIS Kubernetes 5.3.2
- **영향 위치**: `infra/helm/osmu/templates/networkpolicy.yaml:48-150`, `WebConfig.java:43-45`, `infra/helm/osmu/templates/minio.yaml:50-52`
- **원인 및 메커니즘**: `osmu-backend`에 Ingress NetworkPolicy가 없고 인터셉터는 `/api/**`만 검사하므로 클러스터 내 모든 파드가 `/actuator/prometheus`와 `8080` API에 직접 접근 가능합니다. `frontend` 정책 부재, `mariadb`/`minio` Egress 미차단, MinIO `9001` 서비스 포트 개방, Flannel CNI 미적용 위험도 존재합니다.
- **권장 조치**: Calico/Cilium CNI 확인, Default-Deny 정책 추가, `management.server.port: 8081` 분리 및 Prometheus만 허용, `Service/osmu-minio`의 `9001` 포트 제거.

### [HIGH-05] 프론트엔드 동적 `:href` URL 스킴 미검증 + 브라우저 Web Storage 평문 토큰 보관
- **관련 분류**: `CWE-79`, `CWE-922`, `CWE-362` / OWASP A03, A04
- **영향 위치**: `ReadinessWorkflowPanel.vue:338-1313` (10곳), `dashboardReadiness.js:260-1138`, `stores/auth.js:97-108`, `services/apiModules/auth.js:50-70`
- **원인 및 메커니즘**: 리포트 JSON의 `dispatchUrl`/`runsUrl` 10곳이 `http:`/`https:` 검증 없이 `:href`에 바인딩되고, `accessToken`+7일 `refreshToken`이 `localStorage`/`sessionStorage`에 저장되어 `javascript:` 링크나 단일 XSS로 세션이 탈취됩니다. 또한 동시 401 응답 시 `refreshSession()` 중복 호출 레이스 컨디션이 존재합니다.
- **권장 조치**: `new URL()` 기반 `http:`/`https:` 화이트리스트(`toSafeHttpUrl`), `rel="noopener noreferrer"`, `refreshSession()` 싱글톤 락 적용(장기적으로 `refreshToken` `HttpOnly` 쿠키화).

### [HIGH-06] 모든 프론트엔드 Nginx 설정에 웹 보안 헤더 전무
- **관련 분류**: `CWE-1021`, `CWE-693` / OWASP A05
- **영향 위치**: `osmu-frontend/nginx.conf:8-32`, `infra/k8s-overlays/osmu-dev/frontend-nginx-config.yaml:17-41`, `.osmu-run/k8s-deploy-bundle/frontend/nginx.conf:8-32`
- **원인 및 메커니즘**: `Content-Security-Policy`, `X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, `HSTS`, `server_tokens off`가 모두 빠져 있습니다.
- **권장 조치**:
```nginx
server_tokens off;
add_header Content-Security-Policy "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none';" always;
add_header X-Frame-Options "DENY" always;
add_header X-Content-Type-Options "nosniff" always;
add_header Referrer-Policy "strict-origin-when-cross-origin" always;
add_header Permissions-Policy "camera=(), microphone=(), geolocation=(), payment=(), usb=()" always;
```

---

## 5. MEDIUM 취약점 상세 분석 및 패치 명세 (7건)

1. **`[MED-01]` `X-Forwarded-For` 스푸핑 및 공유링크 프록시 신뢰 경계 결함** (`AuditLogService.java:200-207`, `ObjectShareLinkPublicController.java:77-87`, `CWE-290`): 감사 로그 IP 위조 및 K8s Ingress CIDR 미대응. → `server.forward-headers-strategy=framework` 및 신뢰 프록시 CIDR 기반 우측 체인 추출로 통일.
2. **`[MED-02]` 과금 웹훅 SSRF 필터 DNS 및 K8s 내부 서비스명 우회** (`WebhookEndpointPolicy.java:33-50`, `CWE-918`): `InetAddress.getAllByName` 미사용으로 `osmu-minio`, `kubernetes.default.svc`, `nip.io` 우회 가능. → 호출 직전 해석 IP 전체 검증 및 리다이렉트 차단.
3. **`[MED-03]` OIDC 인메모리 `state` DoS·다중 파드 불일치 및 Login CSRF / `GET` `code` 노출** (`OidcAuthorizationService.java:26-61`, `services/apiModules/auth.js:42-48`, `CWE-352`, `CWE-400`, `CWE-598`): 상한 없는 `ConcurrentHashMap` 저장 및 브라우저 쿠키 미바인딩. → DB 또는 서명 `HttpOnly; SameSite=Lax` 쿠키 바인딩 + `POST` 콜백 전환.
4. **`[MED-04]` 백엔드·프론트엔드 CSV 수식 주입** (`AuditLogService.java:232-241`, `useAdminOperationsWorkspace.js:1741-1756`, `CWE-1236`): `=`, `+`, `-`, `@`, `\t`, `\r` 시작 셀 앞 `'` 이스케이프 추가.
5. **`[MED-05]` 비밀번호 변경/초기화 API 부재, 단순 길이 검증, 로그아웃 시 Access Token 잔존** (`UserController.java:26-33`, `CreateUserRequest.java:12`, `AuthController.java:131-142`, `CWE-521`, `CWE-613`): 비밀번호 변경/재설정 엔드포인트 및 `token_valid_after` 기반 즉시 무효화 추가.
6. **`[MED-06]` `/api/s3` 평문 시크릿 헤더(`X-OSMU-Secret-Key`) 허용 및 Ingress 버퍼링 불일치** (`S3RequestAuthService.java:49-52`, `infra/k8s/ingress.yaml:9-13`, `CWE-522`, `CWE-400`): 운영 환경 SigV4 전용 강제 및 `/api/s3` 스트리밍(`proxy-request-buffering: "off"`) 분리.
7. **`[MED-07]` CI/CD 및 컨테이너 공급망 검증 미흡** (`manual-minio-bucket-cors-verification.yml:109-112`, `container-security-ci.yml:34-43`, `image-publish-sign-ci.yml:106-117`, `CWE-494`, `CWE-829`): `mc` SHA-256 검증, GitHub Actions 커밋 SHA 고정, `trivy`/`syft` 다이제스트 고정, `cosign` 다이제스트 서명 및 `--certificate-identity` 검증 적용.

---

## 6. LOW / Hardening 항목 (4건)

1. **`[LOW-01]` `readOnlyRootFilesystem: true` 미적용** (`values.yaml:132-222`): `/tmp`, `/var/cache/nginx`용 bounded `emptyDir`과 `MC_CONFIG_DIR=/tmp/.mc` 적용 후 읽기 전용 전환.
2. **`[LOW-02]` `osmu-dev` `hostPath` 마운트 및 기본 `storage-expansion-rbac.yaml` 상시 배포** (`infra/k8s/kustomization.yaml:7`): 프로덕션 이미지 사용 및 RBAC 옵트인 분리.
3. **`[LOW-03]` 프론트엔드 세션 잔류 및 리다이렉트 정규화** (`useObjectWorkspace.js:693-704`, `LoginView.vue:190-192`, `router/index.js:81-84`): 로그아웃/화면 전환 시 `sessionStorage` 멀티파트 세션·`newSecretKey` 초기화, `rememberedId` 조건 분리, `safeRedirectPath` 백슬래시(`/\`) 차단.
4. **`[LOW-04]` 로컬 Compose · Dockerfile · Ignore 패턴 하드닝** (`docker-compose.yml:11-38`, `osmu-frontend/Dockerfile:5-21`, `.gitignore`): 로컬 포트 `127.0.0.1:` 바인딩, `.osmu-run/reports` 한정 마운트, `npm ci --ignore-scripts`, `.env.*` 패턴 보강, 미사용 `TheWelcome.vue` 등 삭제.

---

## 7. 이미 검증된 우수 보안 통제 (Verified Security Strengths)

- **암호화**: S3 Secret Key 저장 시 매번 랜덤 12바이트 IV 기반 `AES/GCM/NoPadding`(128-bit Tag) 사용 (`AccessKeySecretCipher.java`)
- **비밀번호 & 서명**: `PBKDF2WithHmacSHA256`(120,000회 + 16B Salt) 및 JWT/SigV4/비밀번호 전 구간 상수 시간(`MessageDigest.isEqual`) 비교 (`PasswordService.java`, `JwtTokenService.java`, `S3SignatureV4Verifier.java`)
- **인젝션 방어**: 모든 MariaDB 레포지토리 `?` 바인딩, XML 파서 3곳 `disallow-doctype-decl=true` XXE 차단, JNDI `{0}` 바인딩 및 익명 바인드 차단, 프론트 `v-html`/`innerHTML`/`eval` **0건** 및 소스맵 미노출
- **시크릿 이력 및 K8s 기본 격리**: Git 전체 히스토리 내 `.env`·`.osmu-run` 유출 0건, `backend`/`frontend`/`backup` 파드 비루트 및 `automountServiceAccountToken: false`

---

## 8. 단계별 조치 로드맵 (P0 → P1 → P2 Action Plan)

| 우선순위 | 조치 대상 ID | 핵심 작업 내용 | 검증 방법 |
| :---: | :--- | :--- | :--- |
| **P0 (즉시)** | `CRIT-01`, `CRIT-02`, `CRIT-03`, `CRIT-04`, `MED-05` | • 운영 프로필 `prod` 분리 + K8s TLS·랜덤 시크릿·백업 활성화<br>• `JwtAuthInterceptor` 정규화 경로 강화 + 13개 Admin 컨트롤러 `requireAdmin` 이중 검증<br>• 8개 GitHub Workflows `${{ inputs.* }}` `env:` 분리<br>• 비밀번호 변경/초기화 API 및 즉시 무효화 추가 | `./gradlew test`<br>`helm template` 실패 가드 확인<br>일반 `USER` Admin API 호출 403 확인 |
| **P1 (단기)** | `HIGH-01` ~ `HIGH-06` | • 로그인/공유링크 Rate Limit + 공유링크 PBKDF2·감사로그 추가<br>• `mc` 환경변수 전달(`MC_HOST_`) + 백업 암호화<br>• MariaDB/MinIO `securityContext` + NetworkPolicy/Actuator 8081 분리<br>• Nginx 보안 헤더 + 프론트 `:href` 스킴 화이트리스트 + Refresh 락 | `npm run test:unit && npm run test:e2e`<br>`curl -I` 보안 헤더 확인<br>`kubectl get pod -o jsonpath` UID 비루트 확인 |
| **P2 (중기)** | `MED-01` ~ `MED-04`, `MED-06`, `MED-07`, `LOW-01` ~ `LOW-04` | • 신뢰 프록시 CIDR 기반 클라이언트 IP 추출 통일<br>• 웹훅 DNS 해석 후 사설 IP 차단<br>• OIDC `state` 쿠키/DB 전환 + 백/프론트 CSV 수식 이스케이프<br>• `mc` 체크섬·Actions SHA·`cosign` 다이제스트 서명 + `readOnlyRootFilesystem` | OWASP ZAP / Trivy 스캔 0 High<br>E2E 회귀 및 CSV 다운로드 확인 |

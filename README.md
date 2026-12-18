# Kubernetes Deployments, Resource Limits, Probes, and PDBs (Cấu hình Kubernetes Deployment, Resource Limit, Probe và PDB)

> **Category / Danh mục:** Cloud, DevOps & Platform | **Repository:** `vbc-official/dvo-kubernetes-deployment-manifests` | **License:** MIT

- **EN:** Authors resilient Kubernetes workload manifests with accurate resource requests/limits, startup/readiness/liveness probes, PodDisruptionBudgets, and security contexts.
- **VI:** **Cấu hình Kubernetes Deployment, Resource Limit, Probe và PDB** - Soạn thảo manifest workload Kubernetes bền vững với resource request/limit chuẩn xác, startup/readiness/liveness probe, PodDisruptionBudget và security context.

---

## 1. Overview & Core Capabilities / Tổng quan & Chức năng

This bilingual SEO skill equips AI agents and practitioners with a complete, repeatable execution workflow for **Kubernetes Deployments, Resource Limits, Probes, and PDBs** (**Cấu hình Kubernetes Deployment, Resource Limit, Probe và PDB**):
1. **Input Schema Enforcement / Kiểm tra đầu vào:** Validates 4 required input fields before execution begins.
2. **Structured 5-Step Workflow / Quy trình 5 bước chuẩn:** Guides execution from discovery and standards checks through final deliverable generation.
3. **Guardrails & Quality Gate / Kiểm soát chất lượng:** Enforces domain rules, highlights common failure modes, and provides a 4-item verification checklist.

## 2. When to Use & Sample Prompts / Khi nào sử dụng & Câu lệnh mẫu

- Deploying stateless or stateful services to Kubernetes clusters where pods suffer OOMKills, cascading restarts, or traffic drops during node drains.
- Cluster autoscaler or HPA behaves erratically due to missing or misconfigured CPU/memory requests.
- Hardening workloads to pass Pod Security Standards (Restricted) and production readiness reviews.

**Sample Prompts (EN / VI):**
- *"Use `dvo-kubernetes-deployment-manifests` to execute Kubernetes Deployments, Resource Limits, Probes, and PDBs for my current project."*
- *"Áp dụng skill `dvo-kubernetes-deployment-manifests` (Cấu hình Kubernetes Deployment, Resource Limit, Probe và PDB) cho dự án hiện tại và xuất checklist nghiệm thu."*
- *"Generate the required input template and verification checklist for Kubernetes Deployments, Resource Limits, Probes, and PDBs."*

## 3. Core Principles & Standards / Nguyên tắc & Tiêu chuẩn

- Always separate readinessProbe (traffic routing) from livenessProbe (deadlock recovery) and use startupProbe for slow-booting apps.
- Set memory requests equal to memory limits for predictable Guaranteed/Burstable QoS and avoid CPU limits when unnecessary throttling hurts tail latency.
- Protect availability during voluntary disruptions (upgrades, node drains) with PodDisruptionBudgets and topologySpreadConstraints.

## 4. Required Inputs / Dữ liệu đầu vào

| Input Field | Requirement & Format |
| :--- | :--- |
| **Workload Profile** | Observed steady-state and peak CPU/memory usage, startup duration, and replica count. |
| **Health Endpoints** | HTTP/gRPC/TCP paths for /healthz (liveness) and /readyz (readiness). |
| **Scaling & Availability SLA** | Minimum replicas, HPA metrics, and acceptable disruption budget. |
| **Security Constraints** | Non-root UID, dropped capabilities, and readOnlyRootFilesystem requirements. |

**Sample JSON Payload (`input.json`):**
```json
{
  "Workload Profile": "<Observed steady-state and peak CPU/memory usage,>",
  "Health Endpoints": "<HTTP/gRPC/TCP paths for /healthz (liveness) and >",
  "Scaling & Availability SLA": "<Minimum replicas, HPA metrics, and acceptable di>",
  "Security Constraints": "<Non-root UID, dropped capabilities, and readOnly>"
}
```

## 5. Step-by-Step Workflow / Quy trình thực hiện từng bước

### Step 1: Define Workload Metadata and Pod Security Context
  - Apply standard app.kubernetes.io/* labels and configure runAsNonRoot: true, allowPrivilegeEscalation: false, and capabilities.drop: [ALL].
  - Enable readOnlyRootFilesystem: true and mount emptyDir volumes for /tmp or runtime caches.

### Step 2: Calibrate Resource Requests, Limits, and QoS
  - Set CPU and memory requests from P95 baseline telemetry; set memory limits to prevent noisy-neighbor OOMs.
  - Configure terminationGracePeriodSeconds and a preStop sleep hook (e.g., 5s) to drain in-flight requests before SIGTERM.

### Step 3: Configure Startup, Readiness, and Liveness Probes
  - Add startupProbe for slow-initializing apps so liveness does not kill booting pods.
  - Ensure readinessProbe checks downstream critical dependencies sparingly or local readiness state, while livenessProbe only checks process liveliness.

### Step 4: Add Disruption Budgets and Spreading
  - Create a PodDisruptionBudget (minAvailable or maxUnavailable) matching replica count (never block 100% of drains on single-replica pods).
  - Add topologySpreadConstraints across kubernetes.io/hostname and topology.kubernetes.io/zone.

### Step 5: Validate Manifests Against Schema and Policy
  - Run kubectl apply --dry-run=server, kubeconform, or kyverno/opa policy checks.
  - Simulate a rolling update and node drain in staging to verify zero 5xx responses.

## 6. Rules, Formulas & Guardrails / Quy tắc & Định mức kiểm soát

- RollingUpdate default for zero-downtime: maxUnavailable: 0, maxSurge: 25% (or 1).
- PDB rule: for replicas >= 2, set minAvailable: 1 or maxUnavailable: 1; never set minAvailable == replicas.
- PreStop drain formula: terminationGracePeriodSeconds >= preStopSleep (5-10s) + maxRequestTimeout.

## 7. Common Pitfalls & Verification Checklist / Lỗi thường gặp & Checklist nghiệm thu

### Common Pitfalls to Avoid
- [!] Pointing livenessProbe at a database-dependent endpoint, causing cluster-wide restart storms during brief DB blips.
- [!] Setting minAvailable: 1 on a 1-replica Deployment, permanently blocking cluster node drains and upgrades.
- [!] Omitting preStop hooks, causing kube-proxy/Ingress to route requests to a terminating pod for a few seconds.

### Verification Checklist
- [ ] Hardened Deployment/StatefulSet manifest with securityContext and resource bounds
- [ ] Calibrated startup, readiness, and liveness probe definitions
- [ ] PodDisruptionBudget and topologySpreadConstraints manifests
- [ ] Server-side dry-run and policy validation output

## 8. Installation & Repository Layout / Hướng dẫn Cài đặt & Cấu trúc Kho

### Quick Install / Cài đặt nhanh
```bash
git clone https://github.com/vbc-official/dvo-kubernetes-deployment-manifests.git
```

- **Antigravity Plugin:** Copy this repository into `%USERPROFILE%\.gemini\config\plugins\dvo-kubernetes-deployment-manifests` (Windows) or `~/.gemini/config/plugins/dvo-kubernetes-deployment-manifests` (macOS/Linux).
- **Standalone Skill (Antigravity / Claude Code / Codex / Cursor / Gemini CLI):** Copy `skills/dvo-kubernetes-deployment-manifests/` into `.agents/skills/dvo-kubernetes-deployment-manifests` or `.claude/skills/dvo-kubernetes-deployment-manifests`.

### Repository Layout / Cấu trúc tệp
```text
dvo-kubernetes-deployment-manifests/
├── SKILL.md                              # Bilingual EN/VI agent instruction specification
├── skills/dvo-kubernetes-deployment-manifests/SKILL.md         # Plugin-compatible skill path
├── plugin.json                           # Antigravity plugin manifest
├── README.md                             # Bilingual EN/VI user & SEO guide
└── assets/icon.svg
```

## License / Giấy phép

MIT License - Copyright (c) 2026 Vietnam Enterprise Community Development Co., Ltd. (VBC).

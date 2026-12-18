import fs from "node:fs";
import path from "node:path";

export interface SkillInputSpec {
  field: string;
  detail: string;
}

export interface WorkflowStepSpec {
  stepTitle: string;
  actions: string[];
}

export interface SkillSpecification {
  id: string;
  slug: string;
  title: string;
  description: string;
  category: string;
  language: string;
  inputsRequired: SkillInputSpec[];
  workflowSteps: WorkflowStepSpec[];
  rules: string[];
  pitfalls: string[];
  checklist: string[];
}

export interface ValidationSummary {
  slug: string;
  ready: boolean;
  readinessPercent: number;
  presentFields: string[];
  missingFields: string[];
}

export const SKILL_SPEC: SkillSpecification = {
  "id": "128",
  "slug": "dvo-kubernetes-deployment-manifests",
  "title": "Kubernetes Deployments, Resource Limits, Probes, and PDBs",
  "description": "Authors resilient Kubernetes workload manifests with accurate resource requests/limits, startup/readiness/liveness probes, PodDisruptionBudgets, and security contexts.",
  "category": "Cloud, DevOps & Platform",
  "language": "en",
  "nd30Compliant": false,
  "inputsRequired": [
    {
      "field": "Workload Profile",
      "detail": "Observed steady-state and peak CPU/memory usage, startup duration, and replica count."
    },
    {
      "field": "Health Endpoints",
      "detail": "HTTP/gRPC/TCP paths for /healthz (liveness) and /readyz (readiness)."
    },
    {
      "field": "Scaling & Availability SLA",
      "detail": "Minimum replicas, HPA metrics, and acceptable disruption budget."
    },
    {
      "field": "Security Constraints",
      "detail": "Non-root UID, dropped capabilities, and readOnlyRootFilesystem requirements."
    }
  ],
  "workflowSteps": [
    {
      "stepTitle": "Define Workload Metadata and Pod Security Context",
      "actions": [
        "Apply standard app.kubernetes.io/* labels and configure runAsNonRoot: true, allowPrivilegeEscalation: false, and capabilities.drop: [ALL].",
        "Enable readOnlyRootFilesystem: true and mount emptyDir volumes for /tmp or runtime caches."
      ]
    },
    {
      "stepTitle": "Calibrate Resource Requests, Limits, and QoS",
      "actions": [
        "Set CPU and memory requests from P95 baseline telemetry; set memory limits to prevent noisy-neighbor OOMs.",
        "Configure terminationGracePeriodSeconds and a preStop sleep hook (e.g., 5s) to drain in-flight requests before SIGTERM."
      ]
    },
    {
      "stepTitle": "Configure Startup, Readiness, and Liveness Probes",
      "actions": [
        "Add startupProbe for slow-initializing apps so liveness does not kill booting pods.",
        "Ensure readinessProbe checks downstream critical dependencies sparingly or local readiness state, while livenessProbe only checks process liveliness."
      ]
    },
    {
      "stepTitle": "Add Disruption Budgets and Spreading",
      "actions": [
        "Create a PodDisruptionBudget (minAvailable or maxUnavailable) matching replica count (never block 100% of drains on single-replica pods).",
        "Add topologySpreadConstraints across kubernetes.io/hostname and topology.kubernetes.io/zone."
      ]
    },
    {
      "stepTitle": "Validate Manifests Against Schema and Policy",
      "actions": [
        "Run kubectl apply --dry-run=server, kubeconform, or kyverno/opa policy checks.",
        "Simulate a rolling update and node drain in staging to verify zero 5xx responses."
      ]
    }
  ],
  "rules": [
    "RollingUpdate default for zero-downtime: maxUnavailable: 0, maxSurge: 25% (or 1).",
    "PDB rule: for replicas >= 2, set minAvailable: 1 or maxUnavailable: 1; never set minAvailable == replicas.",
    "PreStop drain formula: terminationGracePeriodSeconds >= preStopSleep (5-10s) + maxRequestTimeout."
  ],
  "pitfalls": [
    "Pointing livenessProbe at a database-dependent endpoint, causing cluster-wide restart storms during brief DB blips.",
    "Setting minAvailable: 1 on a 1-replica Deployment, permanently blocking cluster node drains and upgrades.",
    "Omitting preStop hooks, causing kube-proxy/Ingress to route requests to a terminating pod for a few seconds."
  ],
  "checklist": [
    "Hardened Deployment/StatefulSet manifest with securityContext and resource bounds",
    "Calibrated startup, readiness, and liveness probe definitions",
    "PodDisruptionBudget and topologySpreadConstraints manifests",
    "Server-side dry-run and policy validation output"
  ]
};

export function createInputTemplate(): Record<string, string> {
  const template: Record<string, string> = {};
  for (const item of SKILL_SPEC.inputsRequired) {
    template[item.field] = "";
  }
  return template;
}

export function validateSkillInput(payload: Record<string, unknown>): ValidationSummary {
  const presentFields: string[] = [];
  const missingFields: string[] = [];
  for (const item of SKILL_SPEC.inputsRequired) {
    const raw = payload[item.field];
    const hasValue = raw !== undefined && raw !== null && String(raw).trim().length > 0;
    if (hasValue) presentFields.push(item.field);
    else missingFields.push(item.field);
  }
  const total = SKILL_SPEC.inputsRequired.length;
  const readinessPercent = total > 0 ? Math.round((presentFields.length / total) * 1000) / 10 : 100;
  return { slug: SKILL_SPEC.slug, ready: missingFields.length === 0, readinessPercent, presentFields, missingFields };
}

function runCli(): void {
  const args = process.argv.slice(2);
  if (args.includes("--checklist")) {
    console.log(SKILL_SPEC.checklist.map((item, idx) => `${idx + 1}. [ ] ${item}`).join("\n"));
    return;
  }
  const tplIdx = args.indexOf("--template");
  if (tplIdx !== -1 && args[tplIdx + 1]) {
    const outPath = path.resolve(args[tplIdx + 1]);
    fs.writeFileSync(outPath, JSON.stringify(createInputTemplate(), null, 2) + "\n", "utf8");
    console.log("Wrote template:", outPath);
    return;
  }
  const valIdx = args.indexOf("--validate");
  if (valIdx !== -1 && args[valIdx + 1]) {
    const parsed = JSON.parse(fs.readFileSync(path.resolve(args[valIdx + 1]), "utf8")) as Record<string, unknown>;
    const result = validateSkillInput(parsed);
    console.log(JSON.stringify(result, null, 2));
    if (!result.ready) process.exitCode = 2;
    return;
  }
  console.log(JSON.stringify({
    id: SKILL_SPEC.id,
    slug: SKILL_SPEC.slug,
    title: SKILL_SPEC.title,
    category: SKILL_SPEC.category,
    inputs: SKILL_SPEC.inputsRequired.map((x) => x.field),
  }, null, 2));
}

if (process.argv[1] && process.argv[1].endsWith("skill_runner.ts")) {
  runCli();
}

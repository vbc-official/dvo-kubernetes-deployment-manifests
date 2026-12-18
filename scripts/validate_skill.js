#!/usr/bin/env node
"use strict";

const fs = require("fs");
const path = require("path");

const SKILL_SPEC = {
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

function buildTemplate() {
  const tpl = {};
  for (const item of SKILL_SPEC.inputsRequired) {
    tpl[item.field] = "";
  }
  return tpl;
}

function validateInput(payload) {
  const present = [];
  const missing = [];
  for (const item of SKILL_SPEC.inputsRequired) {
    const val = payload[item.field];
    if (val === undefined || val === null || String(val).trim() === "") missing.push(item.field);
    else present.push(item.field);
  }
  const total = SKILL_SPEC.inputsRequired.length;
  const score = total > 0 ? Math.round((present.length / total) * 1000) / 10 : 100;
  return { slug: SKILL_SPEC.slug, ready: missing.length === 0, readinessPercent: score, presentFields: present, missingFields: missing };
}

function renderFullPlaybook(payload) {
  const val = validateInput(payload || {});
  const out = [
    `# Playbook: [${SKILL_SPEC.id}] ${SKILL_SPEC.title}`,
    `Ready: ${val.ready} (${val.readinessPercent}%)`,
    "",
    "## Steps",
  ];
  SKILL_SPEC.workflowSteps.forEach((s, i) => {
    out.push(`${i + 1}. ${s.stepTitle}`);
    s.actions.forEach((a) => out.push(`   - ${a}`));
  });
  out.push("", "## Rules");
  SKILL_SPEC.rules.forEach((r) => out.push(`- ${r}`));
  return out.join("\n");
}

function main() {
  const args = process.argv.slice(2);
  const tplIdx = args.indexOf("--template");
  if (tplIdx !== -1 && args[tplIdx + 1]) {
    const target = path.resolve(args[tplIdx + 1]);
    fs.writeFileSync(target, JSON.stringify(buildTemplate(), null, 2) + "\n", "utf8");
    console.log("Created template:", target);
    return;
  }
  const valIdx = args.indexOf("--validate");
  if (valIdx !== -1 && args[valIdx + 1]) {
    const result = validateInput(JSON.parse(fs.readFileSync(path.resolve(args[valIdx + 1]), "utf8")));
    console.log(JSON.stringify(result, null, 2));
    if (!result.ready) process.exitCode = 2;
    return;
  }
  if (args.includes("--checklist")) {
    SKILL_SPEC.checklist.forEach((item, i) => console.log(`${i + 1}. [ ] ${item}`));
    return;
  }
  console.log(JSON.stringify({
    id: SKILL_SPEC.id,
    slug: SKILL_SPEC.slug,
    title: SKILL_SPEC.title,
    category: SKILL_SPEC.category,
    requiredFields: SKILL_SPEC.inputsRequired.map((x) => x.field),
  }, null, 2));
}

if (require.main === module) {
  main();
}

module.exports = { SKILL_SPEC, buildTemplate, validateInput };

#!/usr/bin/env python3
"""Python runner and input validator for dvo-kubernetes-deployment-manifests."""

import argparse
import json
import sys
from pathlib import Path
from typing import Any, Dict, List

SKILL_SPEC: Dict[str, Any] = json.loads(r"""{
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
}""")


def build_template() -> Dict[str, str]:
    """Create starter JSON keyed by every required field."""
    return {item["field"]: "" for item in SKILL_SPEC["inputsRequired"]}


def validate_payload(payload: Dict[str, Any]) -> Dict[str, Any]:
    """Validate input JSON against required fields."""
    missing: List[str] = []
    present: List[str] = []
    for item in SKILL_SPEC["inputsRequired"]:
        field = item["field"]
        val = payload.get(field)
        if val is None or (isinstance(val, str) and not val.strip()):
            missing.append(field)
        else:
            present.append(field)
    total = len(SKILL_SPEC["inputsRequired"])
    score = round((len(present) / total) * 100, 1) if total else 100.0
    return {
        "skill": SKILL_SPEC["slug"],
        "ready": len(missing) == 0,
        "readinessPercent": score,
        "presentFields": present,
        "missingFields": missing,
    }


def render_runbook(payload: Dict[str, Any]) -> str:
    """Render structured Markdown runbook from supplied inputs."""
    lines = [
        f"# Runbook: [{SKILL_SPEC['id']}] {SKILL_SPEC['title']}",
        f"- Category: {SKILL_SPEC['category']}",
        "",
        "## Provided Inputs",
    ]
    for item in SKILL_SPEC["inputsRequired"]:
        field = item["field"]
        lines.append(f"- **{field}**: {payload.get(field, '<missing>')}")
    lines.append("")
    lines.append("## Workflow Steps")
    for idx, step in enumerate(SKILL_SPEC["workflowSteps"], start=1):
        lines.append(f"{idx}. **{step['stepTitle']}**")
        for act in step["actions"]:
            lines.append(f"   - {act}")
    lines.append("")
    lines.append("## Checklist")
    for chk in SKILL_SPEC["checklist"]:
        lines.append(f"- [ ] {chk}")
    return "\n".join(lines)


def main() -> int:
    parser = argparse.ArgumentParser(description=f"Runner for {SKILL_SPEC['slug']}")
    parser.add_argument("--info", action="store_true")
    parser.add_argument("--checklist", action="store_true")
    parser.add_argument("--template", metavar="FILE")
    parser.add_argument("--validate", metavar="FILE")
    parser.add_argument("--runbook", metavar="FILE")
    args = parser.parse_args()

    if args.template:
        out_path = Path(args.template)
        out_path.write_text(json.dumps(build_template(), indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
        print(f"Wrote starter input template to {out_path}")
        return 0
    if args.validate:
        data = json.loads(Path(args.validate).read_text(encoding="utf-8"))
        report = validate_payload(data)
        print(json.dumps(report, indent=2, ensure_ascii=False))
        return 0 if report["ready"] else 2
    if args.runbook:
        data = json.loads(Path(args.runbook).read_text(encoding="utf-8"))
        print(render_runbook(data))
        return 0
    if args.checklist:
        for idx, chk in enumerate(SKILL_SPEC["checklist"], start=1):
            print(f"{idx}. [ ] {chk}")
        return 0

    print(json.dumps({
        "id": SKILL_SPEC["id"],
        "slug": SKILL_SPEC["slug"],
        "title": SKILL_SPEC["title"],
        "category": SKILL_SPEC["category"],
        "requiredInputCount": len(SKILL_SPEC["inputsRequired"]),
        "workflowStepCount": len(SKILL_SPEC["workflowSteps"]),
    }, indent=2, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    sys.exit(main())

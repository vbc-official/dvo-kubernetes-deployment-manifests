#!/usr/bin/env bash
set -euo pipefail

SKILL_ID="128"
SKILL_SLUG="dvo-kubernetes-deployment-manifests"
REPO_URL="https://github.com/vbc-official/dvo-kubernetes-deployment-manifests.git"
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

show_help() {
  cat <<EOF
Usage: bash scripts/quickstart.sh [--info | --inputs | --checklist | --template FILE | --validate FILE | --install DIR]
Skill: [${SKILL_ID}] ${SKILL_SLUG}
EOF
}

show_info() {
  printf 'Skill ID: %s\n' "${SKILL_ID}"
  printf 'Slug:     %s\n' "${SKILL_SLUG}"
  printf 'Repo:     %s\n' "${REPO_URL}"
}

show_inputs() {
  printf 'Required inputs for %s:\n' "${SKILL_SLUG}"
  printf '  - %s: %s\n' "Workload Profile" "Observed steady-state and peak CPU/memory usage, startup duration, and replica count."
  printf '  - %s: %s\n' "Health Endpoints" "HTTP/gRPC/TCP paths for /healthz (liveness) and /readyz (readiness)."
  printf '  - %s: %s\n' "Scaling & Availability SLA" "Minimum replicas, HPA metrics, and acceptable disruption budget."
  printf '  - %s: %s\n' "Security Constraints" "Non-root UID, dropped capabilities, and readOnlyRootFilesystem requirements."
}

show_checklist() {
  printf 'Verification checklist for %s:\n' "${SKILL_SLUG}"
  printf '%s\n' "1. [ ] Hardened Deployment/StatefulSet manifest with securityContext and resource bounds"
  printf '%s\n' "2. [ ] Calibrated startup, readiness, and liveness probe definitions"
  printf '%s\n' "3. [ ] PodDisruptionBudget and topologySpreadConstraints manifests"
  printf '%s\n' "4. [ ] Server-side dry-run and policy validation output"
}

MODE="${1:---info}"
case "${MODE}" in
  --help|-h) show_help ;;
  --info) show_info ;;
  --inputs) show_inputs ;;
  --checklist) show_checklist ;;
  --template)
    OUT_FILE="${2:-input-template.json}"
    if command -v python >/dev/null 2>&1; then python "${SCRIPT_DIR}/run_skill.py" --template "${OUT_FILE}"; else node "${SCRIPT_DIR}/validate_skill.js" --template "${OUT_FILE}"; fi
    ;;
  --validate)
    IN_FILE="${2:?Missing input JSON file path}"
    if command -v python >/dev/null 2>&1; then python "${SCRIPT_DIR}/run_skill.py" --validate "${IN_FILE}"; else node "${SCRIPT_DIR}/validate_skill.js" --validate "${IN_FILE}"; fi
    ;;
  --install)
    TARGET_DIR="${2:-.agents/skills/${SKILL_SLUG}}"
    git clone "${REPO_URL}" "${TARGET_DIR}"
    ;;
  *)
    show_help
    exit 1
    ;;
esac

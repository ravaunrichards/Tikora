#!/usr/bin/env python3
"""Read-only audit of Render source-branch drift and configured health URLs."""
import json, os, urllib.request, urllib.error
from urllib.parse import quote
from datetime import datetime, timezone

with open("ops/platform-services.json", encoding="utf-8") as f:
    manifest = json.load(f)
repo = os.environ.get("GITHUB_REPOSITORY", manifest["repository"])
headers = {"Accept": "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28"}
if os.environ.get("GH_TOKEN"):
    headers["Authorization"] = "Bearer " + os.environ["GH_TOKEN"]

def fetch(url, headers_override=None):
    req = urllib.request.Request(url, headers=headers_override or headers)
    with urllib.request.urlopen(req, timeout=20) as response:
        return response.status, json.load(response) if "api.github.com" in url else None

rows = []
for service in manifest["services"]:
    row = dict(service)
    if service["branch"] == manifest["default_branch"]:
        row.update(branch_status="tracks-default-branch", default_branch_ahead_by=0, service_branch_ahead_by=0)
    else:
        url = "https://api.github.com/repos/" + repo + "/compare/" + manifest["default_branch"] + "..." + quote(service["branch"], safe="")
        try:
            _, cmp = fetch(url)
            row.update(branch_status=cmp.get("status", "unknown"),
                       default_branch_ahead_by=cmp.get("behind_by", 0),
                       service_branch_ahead_by=cmp.get("ahead_by", 0),
                       merge_base=(cmp.get("merge_base_commit") or {}).get("sha"))
        except Exception as exc:
            row.update(branch_status="comparison-error", comparison_error=str(exc)[:250])
    if service.get("health_url"):
        try:
            status, _ = fetch(service["health_url"], {"User-Agent":"TIKORA-platform-freshness-audit"})
            row.update(health_status="reachable" if 200 <= status < 400 else "unhealthy", health_http_status=status)
        except urllib.error.HTTPError as exc:
            row.update(health_status="unhealthy", health_http_status=exc.code)
        except Exception as exc:
            row.update(health_status="unreachable", health_error=str(exc)[:250])
    else:
        row["health_status"] = "not-configured"
    rows.append(row)

report = {"generated_at":datetime.now(timezone.utc).isoformat(),"repository":repo,
          "default_branch":manifest["default_branch"],"services":rows,
          "limitations":manifest["notes"] + [
              "This compares Git branches, not actual deployed Render commit SHAs.",
              "Render configuration and environment variables are not queried.",
              "Reachable health endpoints do not prove authenticated end-to-end operation."]}
with open("platform-freshness.json","w",encoding="utf-8") as f:
    json.dump(report,f,indent=2)
lines=["# TIKORA platform freshness report","", "Generated: "+report["generated_at"],"",
       "| Service | Source branch | Branch status | Mainline behind | Service-only ahead | Health |",
       "|---|---|---|---:|---:|---|"]
for r in rows:
    lines.append("| {name} | {branch} | {branch_status} | {default_branch_ahead_by} | {service_branch_ahead_by} | {health_status} |".format(
        name=r["name"],branch=r["branch"],branch_status=r.get("branch_status","unknown"),
        default_branch_ahead_by=r.get("default_branch_ahead_by","?"),
        service_branch_ahead_by=r.get("service_branch_ahead_by","?"),health_status=r.get("health_status","not-configured")))
lines += ["","## Limitations"] + ["- "+x for x in report["limitations"]]
with open("platform-freshness.md","w",encoding="utf-8") as f:
    f.write(chr(10).join(lines)+chr(10))

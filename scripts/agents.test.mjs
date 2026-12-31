import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function read(relativePath) {
  return fs.readFileSync(path.join(root, relativePath), "utf8");
}

test("agent manifest API consumes generated markdown without forcing a browser download", () => {
  const api = read("src/components/agents/agentApi.js");

  assert.match(api, /generateManifest/);
  assert.match(api, /method: "POST"/);
  assert.match(api, /responseType: "text"/);
  assert.match(api, /content: String\(res\?\.data \|\| ""\)/);
  assert.match(api, /filename: match\?\.\[1\] \|\| "AGENT-" \+ id \+ "\.md"/);
});

test("agent detail exposes manifest content for review, copy and download", () => {
  const source = read("src/components/agents/AgentDetail.jsx");

  assert.match(source, /generateManifest\(id\)/);
  assert.match(source, /setManifestDialog\(/);
  assert.match(source, /Get setup prompt/);
  assert.match(source, /Open the setup instructions and copy the prompt into your AI assistant/);
  assert.match(source, /const copyManifest = async/);
  assert.match(source, /navigator\.clipboard\.writeText\(manifestDialog\.content\)/);
  assert.match(source, /Copy setup prompt/);
  assert.match(source, /Click Copy setup prompt below, then paste it into your AI coding assistant or automation client/);
  assert.match(source, /Prompt copied\. Paste it into your AI assistant to get started/);
  assert.match(source, /fullScreen=\{isMobile\}/);
  assert.match(source, /downloadManifest\(manifestDialog\.content/);
  assert.match(source, /This generated file contains a short-lived, single-use enrollment token/);
  assert.doesNotMatch(source, /await downloadManifest\(id\)/);
});

test("agent API exposes permanent deletion", () => {
  const api = read("src/components/agents/agentApi.js");

  assert.match(api, /export async function deleteAgent\(id\)/);
  assert.match(api, /method: "DELETE"/);
  assert.match(api, /AGENTS_API \+ "\/" \+ id \+ "\/"/);
});

test("agent list uses five-item oldest-first pagination", () => {
  const source = read("src/components/agents/Agents.jsx");
  const api = read("src/components/agents/agentApi.js");

  assert.match(source, /Pagination/);
  assert.match(source, /Math\.ceil\(visibleAgentCount \/ 5\)/);
  assert.match(source, /page_size: 5/);
  assert.match(api, /params: \{ page_size: 5, \.\.\.params \}/);
  assert.match(source, /onClick=\{handleRefresh\}/);
  assert.match(source, /const searchAgents = async/);
  assert.match(source, /listAgents\(\{ page: 1, page_size: 5 \}\)/);
  assert.match(source, /Array\.from\(\{ length: totalPages - 1 \}/);
  assert.match(source, /const visibleAgents = searchedQuery/);
});

test("agent detail uses ten-item pagination for credentials and audit", () => {
  const source = read("src/components/agents/AgentDetail.jsx");
  const api = read("src/components/agents/agentApi.js");

  assert.match(source, /credentialsPage/);
  assert.match(source, /auditPage/);
  assert.match(source, /Math\.ceil\(credentialsCount \/ 10\)/);
  assert.match(source, /Math\.ceil\(auditCount \/ 10\)/);
  assert.match(source, /listCredentials\(id, \{ page: credentialsPage, page_size: 10 \}\)/);
  assert.match(source, /listAudit\(id, \{ page: auditPage, page_size: 10 \}\)/);
  assert.match(api, /params: \{ page_size: 10, \.\.\.params \}/);
});

test("agent credentials expose permanent delete action in the API client", () => {
  const api = read("src/components/agents/agentApi.js");

  assert.match(api, /export async function deleteCredential\(agentId, credentialId\)/);
  assert.match(api, /method: "DELETE"/);
  assert.ok(api.includes('url: AGENTS_API + "/" + agentId + "/credentials/" + credentialId + "/"'));
});

test("agent detail exposes credential deletion and provisioning source", () => {
  const source = read("src/components/agents/AgentDetail.jsx");

  assert.match(source, /deleteCredential/);
  assert.match(source, /Delete this credential permanently/);
  assert.match(source, /Provisioned via/);
  assert.match(source, /Request \{event\.request_id/);
  assert.match(source, /credential\.issued_via/);
});

test("agent list exposes provisioning source", () => {
  const source = read("src/components/agents/Agents.jsx");

  assert.match(source, /Provisioned via/);
  assert.match(source, /provisioningLabel/);
});

test("agent list uses a styled dialog for permanent Agent deletion", () => {
  const source = read("src/components/agents/Agents.jsx");

  assert.match(source, /setDeleteTarget/);
  assert.match(source, /open=\{Boolean\(deleteTarget\)\}/);
  assert.match(source, /Delete permanently/);
  assert.match(source, /All credentials, enrollment tokens and idempotency records/);
  assert.doesNotMatch(source, /window\.confirm\(\s*["']Delete Agent/);
});

test("agent detail uses styled dialogs for Agent and credential deletion", () => {
  const source = read("src/components/agents/AgentDetail.jsx");

  assert.match(source, /deleteAgent\(id\)/);
  assert.match(source, /deleteCredential\(id, target\.credential\.id\)/);
  assert.match(source, /open=\{Boolean\(deleteTarget\)\}/);
  assert.match(source, /Delete credential/);
  assert.match(source, /Delete permanently/);
  assert.match(source, /A revoked Agent can still be deleted/);
  assert.doesNotMatch(source, /window\.confirm\(\s*["']Delete this credential/);
  assert.doesNotMatch(source, /window\.confirm\(\s*["']Delete Agent/);
});

test("agent create dialog provides All and Reset scope presets", () => {
  const source = read("src/components/agents/Agents.jsx");

  assert.match(source, />\s*\{tr\("All"\)\}\s*<\/Button>/);
  assert.match(source, />\s*\{tr\("Reset"\)\}\s*<\/Button>/);
  assert.match(source, /scopes: \(scopeCatalog\.scopes \|\| \[\]\)\.map\(\(scope\) => scope\.name\)/);
  assert.match(source, /scopes: \[\.\.\.\(scopeCatalog\.defaults \|\| \[\]\)\]/);
});


test("agent detail requires acknowledgement before newly granting high-risk scopes", () => {
  const source = read("src/components/agents/AgentDetail.jsx");

  assert.match(source, /newlyGrantedHighRisk/);
  assert.match(source, /You are granting high-risk Agent permissions/);
  assert.match(source, /window\.confirm\(/);
});

test("agent create All-scope preset warns before granting every high-risk capability", () => {
  const source = read("src/components/agents/Agents.jsx");

  assert.match(source, /highRiskCount/);
  assert.match(source, /Select all Agent scopes\?/);
  assert.match(source, /elevated shell and destructive operations/);
});

test("Agent scope categories can be selected as a tri-state group in create and edit flows", () => {
  const picker = read("src/components/agents/AgentScopePicker.jsx");
  const create = read("src/components/agents/Agents.jsx");
  const detail = read("src/components/agents/AgentDetail.jsx");

  assert.match(picker, /checked=\{allSelected\}/);
  assert.match(picker, /indeterminate=\{partiallySelected\}/);
  assert.ok(picker.includes("{selectedCount} / {categoryScopes.length}"));
  assert.match(picker, /onToggleCategory\?\.\(category, categoryScopes\)/);
  assert.match(picker, /onToggleScope\?\.\(scope\.name\)/);

  assert.match(create, /const toggleScopeCategory = \(category, scopes\)/);
  assert.match(create, /category includes high-risk or destructive capabilities/);
  assert.match(create, /onToggleCategory=\{toggleScopeCategory\}/);
  assert.match(create, /groups=\{groupedScopes\}/);

  assert.match(detail, /const toggleScopeCategory = \(_category, scopes\)/);
  assert.match(detail, /onToggleCategory=\{toggleScopeCategory\}/);
  assert.match(detail, /groups=\{groupedScopes\}/);
  assert.match(detail, /newlyGrantedHighRisk/);
});

 
test("resource list pages use compact searchable toolbars without duplicate page titles", () => {
  const servicesToolbar = read("src/components/service/services/ServicesToolbar.jsx");
  const networks = read("src/components/networks/Networks.jsx");
  const volumes = read("src/components/volumes/Volumes.jsx");
  const agents = read("src/components/agents/Agents.jsx");

  assert.doesNotMatch(servicesToolbar, /AppsOutlinedIcon|App Library/);
  assert.match(networks, /placeholder=\{tr\("Search networks on this page…"\)\}/);
  assert.match(networks, /filteredNetworks\.map/);
  assert.match(networks, /onClick=\{\(\) => loadNetworks\(page\)\}/);
  assert.doesNotMatch(networks, />\s*Networks\s*<\/Typography>/);
  assert.match(volumes, /placeholder=\{tr\("Search this page of volumes by name, path or service…"\)\}/);
  assert.match(volumes, /filteredVolumes\.map/);
  assert.match(volumes, /onClick=\{\(\) => loadVolumes\(page\)\}/);
  assert.doesNotMatch(volumes, />\s*Volumes\s*<\/Typography>/);
  assert.match(agents, /placeholder=\{tr\("Search agents by name, description or status…"\)\}/);
  assert.match(agents, /onClick=\{handleRefresh\}/);
  assert.match(agents, /const filteredAgents = searchedQuery[\s\S]*?agents\.filter/);
  assert.doesNotMatch(agents, />\s*\{tr\("Agents"\)\}\s*<\/Typography>/);
});

import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { validateAllContent } from "../scripts/validate-content.js";

const BASE_BADGE = {
  id: "first-pr",
  name: "First Pull Request",
  description: "Awarded when your first pull request is merged into OpenTrail.",
  category: "verified",
  icon: "git-pull-request",
  criteria: { type: "merged-prs", count: 1 }
};

function validateBadge(mutate) {
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), "opentrail-badge-"));
  try {
    const badgeDir = path.join(tmpRoot, "content", "badges");
    fs.mkdirSync(badgeDir, { recursive: true });
    const badge = { ...BASE_BADGE };
    mutate(badge);
    fs.writeFileSync(path.join(badgeDir, "first-pr.json"), JSON.stringify(badge), "utf8");
    return { tmpRoot, result: validateAllContent(tmpRoot) };
  } catch (error) {
    fs.rmSync(tmpRoot, { recursive: true, force: true });
    throw error;
  }
}

const INVALID_CRITERIA = [
  ["a missing criteria", (badge) => delete badge.criteria, "criteria is required"],
  ["null criteria", (badge) => { badge.criteria = null; }, "criteria must be a JSON object"],
  ["array criteria", (badge) => { badge.criteria = [{ type: "merged-prs" }]; }, "criteria must be a JSON object"],
  ["string criteria", (badge) => { badge.criteria = "merged-prs"; }, "criteria must be a JSON object"],
  ["an empty criteria object", (badge) => { badge.criteria = {}; }, "criteria.type must be a string"],
  ["a numeric criteria type", (badge) => { badge.criteria = { type: 42 }; }, "criteria.type must be a string"]
];

for (const [label, mutate, expected] of INVALID_CRITERIA) {
  test(`validateAllContent rejects ${label}`, () => {
    const { tmpRoot, result } = validateBadge(mutate);
    try {
      assert.equal(result.valid, false, "an invalid criteria must fail validation");
      const hit = result.errors.find((entry) => entry.includes("first-pr.json") && entry.includes("criteria"));
      assert.ok(hit, `expected a path-specific diagnostic, got: ${result.errors.join("; ")}`);
      assert.ok(hit.includes(expected), `expected "${expected}" in: ${hit}`);
      assert.equal(result.counts.badges, 1, "the badge file must still be counted");
      assert.equal(
        result.errors.filter((entry) => entry.includes("first-pr.json")).length,
        1,
        "a single broken criteria must produce a single diagnostic"
      );
    } finally {
      fs.rmSync(tmpRoot, { recursive: true, force: true });
    }
  });
}

test("validateAllContent accepts a criteria object with a string type and extra keys", () => {
  const { tmpRoot, result } = validateBadge(() => {});
  try {
    assert.equal(result.valid, true, `expected valid content, got: ${result.errors.join("; ")}`);
    assert.equal(result.counts.badges, 1);
  } finally {
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }
});

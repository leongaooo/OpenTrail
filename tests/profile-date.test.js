import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { validateAllContent } from "../scripts/validate-content.js";

function withProfile(profile, run) {
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), "opentrail-profile-"));
  try {
    const contributorDir = path.join(tmpRoot, "content", "contributors");
    fs.mkdirSync(contributorDir, { recursive: true });
    fs.writeFileSync(path.join(contributorDir, "sample.json"), JSON.stringify(profile));
    return run(tmpRoot);
  } finally {
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }
}

function profileWithDate(joinedDate) {
  const profile = {
    handle: "sample",
    displayName: "Sample Contributor",
    joinedDate
  };
  return profile;
}

function dateErrors(joinedDate) {
  return withProfile(profileWithDate(joinedDate), (root) => {
    const result = validateAllContent(root);
    return {
      valid: result.valid,
      joinedDateErrors: result.errors.filter((error) => error.includes('"joinedDate"'))
    };
  });
}

test("rejects a free-form date string and names the file and field", () => {
  const { valid, joinedDateErrors: errors } = dateErrors("yesterday");
  assert.equal(valid, false);
  assert.equal(errors.length, 1);
  assert.ok(
    errors[0].includes(path.join("content", "contributors", "sample.json")),
    `expected the diagnostic to name the file, got: ${errors[0]}`
  );
  assert.ok(errors[0].includes('"joinedDate"'), `expected the field name, got: ${errors[0]}`);
});

test("rejects a single-digit month", () => {
  const { valid, joinedDateErrors: errors } = dateErrors("2026-1-02");
  assert.equal(valid, false);
  assert.equal(errors.length, 1);
});

test("rejects a slash-separated date", () => {
  const { valid, joinedDateErrors: errors } = dateErrors("01/02/2026");
  assert.equal(valid, false);
  assert.equal(errors.length, 1);
});

test("rejects a non-string joinedDate", () => {
  const { valid } = dateErrors(20260102);
  assert.equal(valid, false);
});

test("accepts a YYYY-MM-DD joinedDate", () => {
  const { valid, joinedDateErrors: errors } = dateErrors("2026-01-02");
  assert.equal(valid, true);
  assert.deepEqual(errors, []);
});

test("still reports a missing joinedDate through the required-field check", () => {
  withProfile({ handle: "sample", displayName: "Sample Contributor" }, (root) => {
    const result = validateAllContent(root);
    assert.equal(result.valid, false);
    assert.ok(result.errors.some((error) => error.includes('missing required string field "joinedDate"')));
  });
});

test("accepts the date shape without checking the calendar", () => {
  const { valid, joinedDateErrors: errors } = dateErrors("2026-13-45");
  assert.equal(valid, true);
  assert.deepEqual(errors, []);
});

test("keeps unrelated errors separate from the date diagnostic", () => {
  withProfile({ handle: "sample", displayName: "", joinedDate: "yesterday" }, (root) => {
    const result = validateAllContent(root);
    assert.equal(result.valid, false);
    assert.ok(result.errors.some((error) => error.includes('missing required string field "displayName"')));
    assert.ok(result.errors.some((error) => error.includes('"joinedDate"')));
  });
});

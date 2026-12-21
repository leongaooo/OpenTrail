import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { validateAllContent } from "../scripts/validate-content.js";

const ROOT_ERROR = "root value must be a JSON object";

function withRawFile(relativePath, rawContent, run) {
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), "opentrail-root-"));
  try {
    const target = path.join(tmpRoot, ...relativePath.split("/"));
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, rawContent);
    return run(tmpRoot);
  } finally {
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }
}

function rootErrors(relativePath, rawContent) {
  return withRawFile(relativePath, rawContent, (root) => {
    const result = validateAllContent(root);
    return {
      valid: result.valid,
      errors: result.errors.filter((error) => error.includes(ROOT_ERROR))
    };
  });
}

const QUEST_PATH = "content/quests/git-basics/git-basics-001.json";
const GLOSSARY_PATH = "content/glossary/sample.json";

for (const [label, raw] of [
  ["null", "null"],
  ["false", "false"],
  ["zero", "0"],
  ["an empty string", '""'],
  ["an array", "[]"]
]) {
  test(`reports ${label} as a root type error in a quest file`, () => {
    const { valid, errors } = rootErrors(QUEST_PATH, raw);
    assert.equal(valid, false);
    assert.equal(errors.length, 1);
    assert.ok(errors[0].includes(QUEST_PATH.split("/").join(path.sep)), `expected the file path, got: ${errors[0]}`);
  });

  test(`reports ${label} as a root type error in a glossary file`, () => {
    const { valid, errors } = rootErrors(GLOSSARY_PATH, raw);
    assert.equal(valid, false);
    assert.equal(errors.length, 1);
    assert.ok(errors[0].includes(GLOSSARY_PATH.split("/").join(path.sep)), `expected the file path, got: ${errors[0]}`);
  });
}

test("names the offending root type", () => {
  const { errors } = rootErrors(GLOSSARY_PATH, "null");
  assert.ok(errors[0].includes("null"), `expected the root type, got: ${errors[0]}`);
});

test("keeps malformed JSON diagnostics separate from root type errors", () => {
  const { valid, errors } = rootErrors(GLOSSARY_PATH, "{");
  assert.equal(valid, false);
  assert.deepEqual(errors, []);
  withRawFile(GLOSSARY_PATH, "{", (root) => {
    const result = validateAllContent(root);
    assert.ok(result.errors.some((error) => error.includes("invalid JSON")));
  });
});

test("accepts a valid object root in both collections", () => {
  const glossary = JSON.stringify({
    slug: "sample",
    term: "Sample",
    definition: "A sample glossary entry used to check the JSON root type.",
    author: "tester"
  });
  const { valid, errors } = rootErrors(GLOSSARY_PATH, glossary);
  assert.equal(valid, true);
  assert.deepEqual(errors, []);
});

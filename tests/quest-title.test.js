import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { validateAllContent } from "../scripts/validate-content.js";

function questWithTitle(title) {
  return {
    id: "git-basics-001",
    track: "git-basics",
    title,
    difficulty: "easy",
    points: 10,
    steps: [
      {
        instruction: "Stage the README so it is ready to commit.",
        command: "git add README.md",
        explain: "Staging marks the change as part of the next commit."
      }
    ],
    checks: [{ type: "file-staged" }],
    author: "tester"
  };
}

function titleErrors(title) {
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), "opentrail-title-"));
  try {
    const questDir = path.join(tmpRoot, "content", "quests", "git-basics");
    fs.mkdirSync(questDir, { recursive: true });
    fs.writeFileSync(path.join(questDir, "git-basics-001.json"), JSON.stringify(questWithTitle(title)));
    const result = validateAllContent(tmpRoot);
    return {
      valid: result.valid,
      errors: result.errors.filter((error) => error.includes("title"))
    };
  } finally {
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }
}

test("rejects a 101 character title and names the file and field", () => {
  const { valid, errors } = titleErrors("A".repeat(101));
  assert.equal(valid, false);
  assert.equal(errors.length, 1);
  assert.ok(
    errors[0].includes(path.join("content", "quests", "git-basics", "git-basics-001.json")),
    `expected the diagnostic to name the file, got: ${errors[0]}`
  );
  assert.ok(errors[0].includes("title"), `expected the field name, got: ${errors[0]}`);
});

test("accepts a 100 character title", () => {
  const { valid, errors } = titleErrors("A".repeat(100));
  assert.equal(valid, true);
  assert.deepEqual(errors, []);
});

test("counts code points, so 99 letters plus one emoji stay within the limit", () => {
  const title = "A".repeat(99) + "🚀";
  assert.equal(title.length, 101, "the fixture should exceed 100 UTF-16 units");
  const { valid, errors } = titleErrors(title);
  assert.equal(valid, true);
  assert.deepEqual(errors, []);
});

test("rejects 100 emoji plus one more code point", () => {
  const { valid, errors } = titleErrors("🚀".repeat(101));
  assert.equal(valid, false);
  assert.equal(errors.length, 1);
});

test("keeps the trimmed minimum of five characters", () => {
  const { valid, errors } = titleErrors("   a   ");
  assert.equal(valid, false);
  assert.equal(errors.length, 1);
  assert.ok(errors[0].includes("at least 5"), `expected the minimum message, got: ${errors[0]}`);
});

test("accepts a five character title", () => {
  const { valid } = titleErrors("Stage");
  assert.equal(valid, true);
});

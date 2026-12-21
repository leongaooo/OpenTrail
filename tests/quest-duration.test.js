import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { validateAllContent } from "../scripts/validate-content.js";

function questWithMinutes(estimatedMinutes) {
  const quest = {
    id: "git-basics-001",
    track: "git-basics",
    title: "Stage a single file",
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
  if (estimatedMinutes !== undefined) quest.estimatedMinutes = estimatedMinutes;
  return quest;
}

function runQuest(estimatedMinutes, run) {
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), "opentrail-duration-"));
  try {
    const questDir = path.join(tmpRoot, "content", "quests", "git-basics");
    fs.mkdirSync(questDir, { recursive: true });
    fs.writeFileSync(
      path.join(questDir, "git-basics-001.json"),
      JSON.stringify(questWithMinutes(estimatedMinutes))
    );
    return run(validateAllContent(tmpRoot));
  } finally {
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }
}

function durationErrors(estimatedMinutes) {
  return runQuest(estimatedMinutes, (result) => ({
    valid: result.valid,
    errors: result.errors.filter((error) => error.includes("estimatedMinutes"))
  }));
}

test("rejects 61 minutes and names the file and field", () => {
  const { valid, errors } = durationErrors(61);
  assert.equal(valid, false);
  assert.equal(errors.length, 1);
  assert.ok(
    errors[0].includes(path.join("content", "quests", "git-basics", "git-basics-001.json")),
    `expected the diagnostic to name the file, got: ${errors[0]}`
  );
  assert.ok(errors[0].includes("estimatedMinutes"), `expected the field name, got: ${errors[0]}`);
});

test("rejects 0 minutes", () => {
  const { valid, errors } = durationErrors(0);
  assert.equal(valid, false);
  assert.equal(errors.length, 1);
});

test("rejects a fractional estimate", () => {
  const { valid, errors } = durationErrors(1.5);
  assert.equal(valid, false);
  assert.equal(errors.length, 1);
});

test("rejects null and numeric strings", () => {
  assert.equal(durationErrors(null).valid, false);
  assert.equal(durationErrors("10").valid, false);
});

test("accepts the 1 and 60 minute endpoints", () => {
  assert.equal(durationErrors(1).valid, true);
  assert.equal(durationErrors(60).valid, true);
});

test("accepts an omitted estimate", () => {
  const { valid, errors } = durationErrors(undefined);
  assert.equal(valid, true);
  assert.deepEqual(errors, []);
});

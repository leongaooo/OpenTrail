import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { buildAllIndexes } from "../scripts/build-index.js";

test("空工作区：五个索引都生成、计数全为 0，不抛异常", () => {
  // 全新克隆里 content/ 还没写任何文件，是最常见的首次运行状态
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "opentrail-empty-"));
  try {
    const counts = buildAllIndexes(root);
    assert.deepEqual(counts, { quests: 0, badges: 0, glossary: 0, contributors: 0, tips: 0 });

    const expected = [
      ["quests-index.json", "quests"],
      ["badges-index.json", "badges"],
      ["glossary-index.json", "terms"],
      ["contributors.json", "contributors"],
      ["tips-index.json", "tips"]
    ];
    for (const [file, listKey] of expected) {
      const full = path.join(root, "generated", file);
      assert.ok(fs.existsSync(full), `${file} 应被生成，即使没有任何内容`);
      const parsed = JSON.parse(fs.readFileSync(full, "utf8"));
      assert.equal(parsed.count, 0, `${file} 的 count 应为 0`);
      assert.deepEqual(parsed[listKey], [], `${file} 的 ${listKey} 应为空数组而不是 undefined`);
    }
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

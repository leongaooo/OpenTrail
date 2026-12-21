import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { validateAllContent } from "../scripts/validate-content.js";

function write(root, relPath, content) {
  const full = path.join(root, relPath);
  fs.mkdirSync(path.dirname(full), { recursive: true });
  fs.writeFileSync(full, content);
}

test("坏内容不短路：多个文件的错误全部累积，且带文件名", () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "opentrail-invalid-"));
  try {
    // 1) 完全不是 JSON
    write(root, "content/quests/git-basics/git-basics-001.json", "{ not json ");
    // 2) 合法 JSON，但 id 与文件名不符
    write(
      root,
      "content/quests/git-basics/git-basics-002.json",
      JSON.stringify({ id: "git-basics-999", track: "git-basics" })
    );
    // 3) 另一个集合（glossary）缺必填字段：跨集合的错误也要一起报
    write(root, "content/glossary/stash.json", JSON.stringify({ slug: "stash" }));

    const result = validateAllContent(root);
    assert.equal(result.valid, false);

    const joined = result.errors.join("\n");
    const has = (needle) => joined.includes(needle);

    assert.ok(has("git-basics-001.json"), "第一个坏文件必须出现在错误里");
    assert.ok(has("invalid JSON"), "非 JSON 文件应报 invalid JSON");
    assert.ok(has("git-basics-002.json"), "第二个坏文件必须也出现（错误不能在第一处就停）");
    assert.ok(
      has('git-basics-999') || has("must match filename"),
      "id 与文件名不符应被指出"
    );
    assert.ok(has("stash.json"), "glossary 的问题不能因为 quests 先报错就被跳过");
    assert.ok(has('missing required string field'), "缺必填字段要给具体字段名");

    // 至少三个文件各贡献了错误：这就是「累积」与「短路」的区别
    const distinctFiles = new Set(
      result.errors.map((e) => e.split(":")[0].trim()).filter((p) => p.endsWith(".json"))
    );
    assert.ok(distinctFiles.size >= 3, `期望至少 3 个文件报错，实际 ${[...distinctFiles].join(", ")}`);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

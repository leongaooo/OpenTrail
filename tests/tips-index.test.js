import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { buildAllIndexes } from "../scripts/build-index.js";

function makeTipsWorkspace() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "opentrail-tips-"));
  const tipsDir = path.join(root, "content", "tips");
  fs.mkdirSync(tipsDir, { recursive: true });
  // 有 H1：标题取一级标题，而不是文件名
  fs.writeFileSync(path.join(tipsDir, "git-stash.md"), "# Stash Before You Switch\n\nKeep the tree clean.\n");
  // 没有 H1：标题回退到 slug，不该产出 undefined / 空标题
  fs.writeFileSync(path.join(tipsDir, "no-heading.md"), "Just a paragraph, no heading.\n");
  // 下划线开头是草稿约定，必须跳过
  fs.writeFileSync(path.join(tipsDir, "_draft.md"), "# Draft tip\n");
  // 非 md 文件不参与
  fs.writeFileSync(path.join(tipsDir, "notes.txt"), "# Not a tip\n");
  return root;
}

test("tip discovery: 有 H1 取标题、无 H1 回退 slug、下划线开头跳过", () => {
  const root = makeTipsWorkspace();
  try {
    const counts = buildAllIndexes(root);
    assert.equal(counts.tips, 2, "只有两个正式 tip 应被收录");

    const index = JSON.parse(fs.readFileSync(path.join(root, "generated", "tips-index.json"), "utf8"));
    assert.equal(index.count, 2);
    assert.deepEqual(
      index.tips.map((tip) => tip.slug),
      ["git-stash", "no-heading"],
      "tips 应按 slug 排序"
    );
    assert.deepEqual(
      index.tips.map((tip) => tip.title),
      ["Stash Before You Switch", "no-heading"],
      "缺一级标题时标题回退为 slug，不能是 undefined"
    );
    assert.deepEqual(
      index.tips.map((tip) => tip.path),
      ["content/tips/git-stash.md", "content/tips/no-heading.md"],
      "path 必须是仓库相对路径，供站点直接取用"
    );
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

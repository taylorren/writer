---
name: writer-wiki-sync
description: >-
  借鉴 Karpathy LLM Wiki 模式（完全独立于外部项目，仅作用于本工坊 data/inkwell.db 与 data/wiki_log.md），以“正文为 Raw Sources、设定集为持续编译的 Wiki”为原则，由 LLM 通读新增或改动的章节正文，语义判定每条人物、地点、道具、世界观设定与剧情线索是否真实出场（区分“已写透 / 铺垫 / 提及”），自动将结构化 appearances 写回设定集 details_json，并在 data/wiki_log.md 追加变更日志。彻底取代易误报的标题字面匹配。当用户说“同步wiki”“更新设定集出场”“/writer-wiki-sync”“我刚写完一节，帮我更新设定”时激活。
---

# Inkwell LLM Wiki 同步员（Writer Wiki Sync）

本技能将 **LLM Wiki** 的 `Raw Sources → Compiled Wiki → Log` 工作流完整内建于 Inkwell Studio，**不依赖、不读写任何外部 `llm-wiki` 项目**，所有小说私有数据仅保存在本项目的 `data/` 目录（已被 `.gitignore` 排除）。

---

## 核心原则

1. **`documents`（正文）是唯一真相（Raw Sources）**：本技能**绝不修改**任何正文内容。
2. **`story_entities`（设定集）是持续编译的知识库（The Wiki）**：由 LLM 负责做枯燥的交叉引用、出场记录、别名归并、状态更新——作者不必再为了匹配统计而强行修改条目标题或硬塞括号别名。
3. **语义判定优先于字面匹配**：前端 `src/utils/ideaChecks.ts` 会优先读取 `details_json.appearances` 数组；只有尚未被本技能编译过的条目，才会回退到字面匹配。

---

## `details_json.appearances` 数据契约

每个条目 `details_json` 中维护可选数组：

```json
"appearances": [
  {
    "docId": "文档UUID",
    "docTitle": "楔子二",
    "status": "铺垫",
    "note": "第17段：某核心规矩或设定首次在正文中落地"
  }
]
```

- `status` 取值：
  - **`已写透`**：该设定/人物/事件在本场中有明确行动、对话、展开描写或阶段性落点。
  - **`铺垫`**：有实质线索、伏笔、间接交代或核心规则亮相，但尚未完全展开。
  - **`提及`**：仅顺口提到名字或背景，没有具体展开。
- **宁缺毋滥**：只有真正出现在正文中的条目才写入 `appearances`；未出现的条目写为空数组 `[]`（前端会准确显示 **`尚未写入正文`**，而不是回退到容易误报的字面匹配）。

---

## 执行流程（Ingest）

1. **读取现状**：
   - 从 `/home/tr/projects/writer/data/inkwell.db` 读取目标项目的所有 `documents`（按 `sort_order` 排序）和所有 `story_entities`。
   - 如果用户指定了某个章节/小节，只精读该小节并增量更新 `appearances`；否则对比 `data/wiki_log.md` 或全量读取最新正文。
2. **语义编译交叉引用**：
   - 逐段核对每条人物（含化名、绰号，如 `主角真名 = 化名 = 绰号`）、地点、道具、世界观规则、剧情线索是否**真正**出现在对应 `document` 中。
   - **严防两类常见误报**：
     - 通用词撞车（例如正文写“写了一封信” ≠ 特定道具“主角收到的神秘来信”）；
     - 关联标签撞车（例如正文只提到关联角色A ≠ 仅挂着标签A的未出场条目B已出场）。
   - **严防漏判**：
     - 正文使用化名/简称/意象描述（例如“祖师爷定下的规矩” = `江湖规矩`，“占卜体系”的简称描写）。
3. **写回 `data/inkwell.db`**：
   - 仅更新 `story_entities.details_json`（保留原有 `image`、`imageName`、`group`、`relations` 等所有字段，绝不覆盖丢失！）和 `updated_at`。
   - 如发现用户改动了正文中某条重要的新事实，顺手在 `summary` 中补一句提示或向用户确认后再改。
4. **追加时间线日志 `data/wiki_log.md`**：
   - 追加一行标准格式记录：
     ```markdown
     ## [YYYY-MM-DD HH:MM] sync | 同步范围
     - 新增/更新出场：X 条
     - 发现未建卡新对象：列出 1–5 个（如有）
     ```
5. **简洁汇报**：
   - 汇报本次更新了几条（重点列出刚从 `尚未写入正文` 变为 `出现于 X 场` 的条目，以及被纠偏去掉误报的条目）。
   - 若正文中出现重要新人物/地点/道具尚未建卡，**只列清单问用户要不要建**，不擅自往设定集塞一堆垃圾卡片。

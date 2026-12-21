---
title: AI研发流程深度解析（二十）：Context Engineering 学术框架全景——从原语到成熟度模型（第18篇姐妹篇）
description: 作为第18篇（Thariq产品实践视角）的姐妹篇，从LangChain四种操作原语、Unblocked五条质量原则与三阶段成熟度模型、以及Lossfunk/Manus的实战教训出发，把Context Engineering收敛为一套可操作的工程框架。
tags:
  - 研发流程
  - Context Engineering
  - 上下文工程
  - 框架
date: '2026-08-22'
categories:
  - AI编程实践
  - AI研发流程深度解析
lang: zh-CN
---

> **日期：** 2026-08-22
> **核心问题：** 第十八篇从 Thariq 的实践视角定义了 Context Engineering 是流程的"第二轴"——回答"用什么信息做"。但产品视角只给了方向，没给工具箱。本文作为姐妹篇，从 LangChain 的四种操作原语、Unblocked 的五条质量原则与三阶段成熟度模型、以及 Lossfunk / Manus 的实战教训出发，把 Context Engineering 收敛成一套可落地的工程框架。

---

![AI研发流程深度解析（二十）：Context Engineering 学术框架全景——从原语到成熟度模型（第18篇姐妹篇）](/images/dev-process/dev-process-20-context-engineering-framework.png)

## 引言

第十八篇我们借 Thariq 的实验，把 Context Engineering 立为流程设计的第二轴，并提炼了四条实践原则（约束最小化、Progressive Disclosure、接口优于示例、Reference 形态多样化）。那篇的落脚点是"方向"——告诉我们该往哪走。

但方向不等于工具箱。当我们要真正设计一个 Agent 的上下文策略时，会卡在一堆具体问题前：哪些信息该写进 context？从一大堆候选里该选哪些？context 满了怎么办？不同来源的信息怎么摆才不会互相干扰？

2025-2026 年的工程社区恰好沉淀出了一套可操作的"零件"：LangChain 把操作收敛为四种原语，Unblocked 把质量收敛为五条原则和三阶段成熟度，Lossfunk、Manus 等团队则从真实惨案里总结了"什么会烂掉"。本文把这些零件组装起来，作为第十八篇的**工程补完**——前者给北极星，本文给施工图。

需要强调的边界：第十八篇的素材来自 Anthropic 官方产品实践，本文的素材来自社区工程总结。两者立场不同、粒度不同，但指向同一座山——**在"放什么、不放什么、什么时候放"上做对决策，比在"写更多指令"上努力更重要**。

为了把"零件"和"本系列项目"咬合起来，下面每讲一个概念，都会尽量对应到我们已经拆解过的某个具体项目（Superpowers、OpenSpec、ECC、mattpocock-skills、gstack、Thariq 的 Claude Code 实践），避免它沦为悬空的术语。

---

## 1. 四种操作原语：LangChain 的 Write / Select / Compress / Isolate

LangChain 把"管理上下文"拆成四种互不重叠的基本操作。理解这四者的边界，是设计任何上下文策略的起点。

### 1.1 原语定义与项目对应

- **Write（写）**：从零生成上下文。例如让模型先总结一遍对话、或生成一份项目背景速览，再喂给自己。上下文不是"找到的"，而是"现造的"。
  - *项目对应*：Superpowers 的 Progress Ledger 由 Agent 持续**写**入进度与决策；Thariq 说的 auto-memory 本质是模型自主**写**记忆，而非靠人维护文件。
- **Select（选）**：从一大池候选中检索/筛选相关片段。例如 RAG 检索、按 issue 相关性挑文件、按 task 挑 skill。上下文是"从已有里挑出来的"。
  - *项目对应*：OpenSpec 用 delta 格式让 Agent **选**取相关 spec 片段而非全量；gstack 的 Context Recovery 在会话中段**选**回丢失的关键上下文；一切 RAG 检索都是 Select。
- **Compress（压）**：对已有上下文做缩短/摘要，使其适配窗口。例如把长日志压成要点、把多轮对话压成摘要。上下文是"原有的但缩水了"。
  - *项目对应*：gstack 的 Context Recovery 既 Select 也 Compress——它把膨胀的上下文压缩回窗口；各类"日志摘要""对话摘要"提示词都是 Compress。
- **Isolate（隔）**：把不同上下文分到独立窗口/线程，避免互相干扰。例如子 Agent 用自己的 context、不同任务用不同会话。上下文是"分开放的"。
  - *项目对应*：Superpowers 的 SDD 子 Agent 各自持有独立 context；gstack 的并行 sprint 每个 sprint 拥有隔离的工作上下文。这正是 Isolate 的工程形态。

**关键洞察**：绝大多数团队只用了其中一两种——RAG 重度依赖 Select，长上下文模型重度依赖 Write（让模型自己总结），却忽略了 Compress 和 Isolate。但真实场景往往四者并用：先 Select 出相关文件，Write 一份背景摘要，Compress 掉冗余日志，Isolate 把敏感/无关上下文隔离。只懂 Select 的上下文策略，本质是"把检索当工程全部"。本系列拆解的项目里，gstack 是四原语用得最齐的（Select+Compress 在 Context Recovery、Isolate 在并行 sprint、Write 在 preamble 自动生成），这也解释了为什么它在"长会话不崩"上表现突出。

### 1.2 与第十八篇六转变的映射

把这四种原语对照第十八篇的 6 个 Then→Now 转变，会发现它们正好对应不同的转变落点：

| 第十八篇转变 | 对应的原语 | 含义 |
|---|---|---|
| Upfront → Progressive Disclosure | Select + Isolate | 不一次性全装，按需 Select、隔离加载 |
| Repeat → Simple Tool Descriptions | Compress | 重复约束压成一处定义，减少冗余 context |
| CLAUDE.md → Auto-memory | Write | 模型自动 Write 记忆，而非靠人维护文件 |
| Simple Specs → Rich References | Select + Write | 用代码/测试/mockup 作 reference，靠 Select 精准取用 |

这印证了第十八篇的判断——Context Engineering 不是单一技巧，而是**一组正交操作的组合策略**。原语给了我们"动词表"，第十八篇的六转变给了我们"何时用哪个动词"的判据。两者拼起来，才是完整的工程语言。

---

## 2. 上下文质量的五条原则：Unblocked

原语解决"能做什么"，原则解决"做得好不好"。Unblocked 把上下文质量收敛为五条原则——它们不是操作步骤，而是验收标准：一份上下文好不好，拿这五条逐条过。

### 2.1 五原则解读

- **Completeness（完整）**：该有的都在。缺了关键信息，模型只能猜——而猜错比没有上下文更危险，因为它看起来"有道理"。
- **Parsimony（精简）**：不该有的都不在。与第十八篇"约束最小化"同源——多余信息不是无害的，它会稀释注意力、制造冲突（第十八篇的"认知负担"）。
- **Freshness（新鲜）**：是最新的。过时的上下文比缺失更坑——模型基于旧架构决策改新代码，制造隐蔽回归。
- **Authority（权威）**：来源可信。同一事实有冲突版本时，该信哪个？需要明确的权威层级（如官方文档 > 团队约定 > 个人笔记）。
- **Permission-awareness（权限意识）**：该不该放。某些信息（密钥、他人隐私、未授权代码）即使相关也不可入 context。这是安全边界，不是工程优化。

**关键洞察**：Completeness 和 Parsimony 是一对张力——前者怕少、后者怕多。第十八篇的"约束最小化"其实是 Parsimony 在"约束"子集上的特例。而 Freshness + Authority 处理的是"多源冲突"，Permission-awareness 处理的是"能不能放"——这三条是 LangChain 原语里没有覆盖的"质量维度"，补上了"工程正确性"和"安全"两块。比如 ECC 的 delivery-gate 在合入前重新校验 context 的 Freshness（代码是否已变）与 Authority（以哪份契约为准），正是原则落进流程约束的实例。

### 2.2 三阶段成熟度模型：files → layer → engine

Unblocked 还给了组织演进的路线图——上下文管理成熟度分三阶段：

- **Files（文件阶段）**：上下文是散落的手写文件（CLAUDE.md、README、CONTEXT.md）。人写、人维护、人决定何时读。这是我们前文多数项目的现状（mattpocock 的 CONTEXT.md、Superpowers 的 Progress Ledger 都在此阶段）。
- **Layer（分层阶段）**：上下文按层组织（项目层 / 用户层 / Agent 层 / task 层），每层有既定加载规则。例如项目约定自动注入、用户偏好按需注入、task 上下文按步注入。gstack 的 preamble + Context Recovery 接近此阶段。
- **Engine（引擎阶段）**：上下文由引擎自动组装——根据任务、模型状态、历史表现动态决定 Write/Select/Compress/Isolate 的组合。第十八篇 Thariq 说的 auto-memory、deferred loading，正是 Engine 阶段的雏形。

把本系列项目放在这个刻度上，会得到一个有信息量的谱系：

| 项目 | 所处阶段 | 证据 |
|---|---|---|
| mattpocock-skills（CONTEXT.md） | Files | 人手写、人维护的上下文文件 |
| Superpowers（Progress Ledger） | Files → Layer 过渡 | Ledger 由 Agent 写但仍是显式文件 |
| ECC（context variables + delivery-gate） | Layer | 上下文按变量分层、合入前重新校验 |
| gstack（preamble + Context Recovery） | Layer（偏深） | 自动注入分层上下文 + 会话中段自动恢复 |
| Thariq / Claude Code 实践 | Engine 雏形 | auto-memory、deferred loading 按状态动态组装 |

**实践方向**：成熟度不是越高越好，而是**匹配团队和模型的现实**。中小团队在 Files 阶段把"五原则"用熟（尤其 Completeness + Parsimony + Permission-awareness），比强行上 Engine 更务实。第十八篇的"模型能力拐点"在此也成立——Engine 阶段依赖模型有足够 judgement 来自主管理上下文，弱模型硬上 Engine 只会更乱。换言之：先把手写文件写对，再谈自动引擎。

---

## 3. 来自实战的血泪教训：Lossfunk / Manus 与 context rot

原则和原语是"应该怎样"，实战教训是"怎样会炸"。Lossfunk 的 6 tips、Manus 的 7 lessons，以及社区广泛讨论的 "context rot / needle-in-haystack"，共同指向一个被浪漫化叙述掩盖的真相：**更长的上下文不等于更好的上下文**。

### 3.1 context rot 与 needle-in-haystack

"Needle-in-haystack" 测试早有结论：当关键信息埋在很长 context 的中段，模型检索/利用效率会随长度下降——信息"在"，但模型"看不到"。这就是著名的 "lost in the middle" 现象：模型更擅长利用开头和结尾的信息，中间段落的利用率显著走低。Lossfunk 等人把它命名为 **context rot**：上下文越长，有效利用率越低，边际信息甚至变成噪声。

这直接挑战"把能装的都装进去"的朴素直觉。它与 Unblocked 的 Parsimony 原则、第十八篇的 Progressive Disclosure 完全共鸣——但给出了**量化动机**：不是"精简更优雅"，而是"塞满会物理性地降低模型对你最关心那条信息的注意力"。Manus 的 7 lessons 里反复出现"上下文要少而精""中间信息会被忽略"，正是这一物理约束的产品化表达。

### 3.2 长上下文的注意力衰减对流程的启示

把 context rot 映射回7节点框架，得到一条反直觉的流程建议：

- **Execute 节点**：不要一上来把整个 plan + spec + 相关代码全灌进去。按 task 切分 context（Isolate），每个 task 只带它需要的——这既是 Progressive Disclosure，也是对 context rot 的防御。
- **Review 节点**：按 diff 范围加载上下文，而非全量代码。全量代码里藏着 context rot，让评审 Agent "看漏"关键变更。
- **Archive 节点**：历史全量加载必然触发 context rot。应 Select 出"与本次合并相关的历史决策"，而非整本 changelog。

**关键洞察**：context rot 是第十八篇"认知负担"论点在工程层的物证——只不过第十八篇说的是"约束冲突消耗 judgement"，context rot 说的是"信息过载物理性降低注意力"。两者合力证明同一件事：**上下文工程的精髓是减法，不是加法**。这与第十五篇"流程的自然倾向是膨胀"形成闭环——流程会膨胀，上下文也会膨胀，而两者都需要主动的"简化纪律"。

### 3.3 五个常见反模式（以及如何用框架识别）

实战教训最浓缩的形态，是"反面教材"。下面五个反模式，几乎每个都对应某个原语或原则的缺失，可作为日常自查清单：

1. **上下文倾倒（Context Dumping）**：把整个仓库、整本文档一股脑塞进 context。违反 **Parsimony**，直接触发 context rot。→ 改为 Select + Compress，只取相关片段。
2. **单原语依赖（Select-only）**：只会 RAG 检索，不会 Compress/Isolate。长链路任务里检索到的碎片互相打架。→ 补上 Compress（去重摘要）与 Isolate（分线程）。
3. **陈旧上下文（Stale Context）**：基于上周的架构快照改今天的代码，制造隐蔽回归。违反 **Freshness**。→ 在关键节点重新 Select 最新状态（如 ECC 的 delivery-gate 重新校验）。
4. **权威冲突（Authority Clash）**：文档、代码注释、口头约定三处说法不一，模型随机采信。违反 **Authority**。→ 明确权威层级，让 Select 优先取权威源。
5. **权限越界（Permission Leak）**：把密钥、他人隐私、未授权代码塞进共享 context。违反 **Permission-awareness**。→ 在 Isolate 注入前做权限过滤，敏感信息永不进主上下文。

这五个反模式也解释了为什么很多团队"上了 RAG 却更烂"——他们只补了 Select，却没补 Parsimony 和 Permission-awareness，结果是"更多噪声 + 更大风险"，而非"更好上下文"。

### 3.4 一个前后对比：Archive 节点的上下文策略

把框架落到具体节点，看"坏上下文"和"好上下文"长什么样。以本系列的 Archive（归档）节点为例：

- **坏策略**：每次合并都把整本 changelog、所有历史 PR、完整对话记录全量灌入 Agent 上下文，指望它"什么都记得"。结果触发 context rot，Agent 在中间段落漏掉关键历史决策，重复踩坑。
- **好策略**：用 Select 取出"与本次合并相关的历史决策"（按文件/模块相关性检索）；用 Compress 把长决策记录压成要点；用 Write 生成一份"本次合并须知"摘要；敏感历史（含密钥的提交）用 Permission-awareness 过滤掉。最终进入上下文的，是 5% 的相关信息，而非 100% 的噪音。

同一节点，两种策略，效果天差地别——差别不在"信息多不多"，而在"用了哪几个原语、逐条过了哪几条原则"。这正是框架的价值：它把"上下文好不好"从玄学变成可逐项验收的清单。

---

## 4. 收敛为可操作框架：与第十八篇互补

把前三节的零件组装起来，得到一套三层框架——它和第十八篇的"四原则"互补，而非重复。

### 4.1 原语 × 原则 × 成熟度

```
                  Write ─┐
                  Select ─┼─ 操作层（动词：能做什么）
                  Compress┤
                  Isolate ─┘
                      ×
   Completeness / Parsimony / Freshness / Authority / Permission-awareness
                      （质量层：做得好不好）
                      ×
        Files ──→ Layer ──→ Engine（演进层：组织处在哪阶段）
```

- **操作层（原语）** 回答"用什么动作管理上下文"——LangChain 的四类。
- **质量层（原则）** 回答"管理得好不好"——Unblocked 的五条，逐条验收。
- **演进层（成熟度）** 回答"组织整体处在什么水位"——Files/Layer/Engine，决定你能玩多花。

三层正交：同一个 Layer 阶段（演进层）的团队，可以组合不同原语、用五原则验收。这跟第十八篇"7节点 × 约束机制 × Context Engineering"的三维框架是同构的——Context Engineering 自己内部也是三维。值得注意的是，演进层不是越高越好：一个处在 Files 阶段的团队，照样可以用齐四原语、逐条过五原则把"手写文件"写到极致；Engine 是方向，不是前提。

### 4.2 在7节点上的落点

把框架落到本系列的主轴上，每个节点有典型的原语组合与质量验收重点：

| 7节点 | 典型原语组合 | 质量验收重点 |
|---|---|---|
| Explore | Select（检索现有系统）+ Write（生成背景摘要） | Completeness（别漏关键模块） |
| Spec | Select（取相关 contract）+ Write（写 rich reference） | Authority（以代码/测试为权威源） |
| Plan | Compress（压成要点）+ Isolate（按 task 隔离） | Parsimony（别带无关上下文） |
| Execute | Isolate（按 task 切 context） | Freshness（用最新代码状态） |
| Review | Select（按 diff 范围）+ Compress | Parsimony + Freshness |
| Verify | Select（按变更影响取测试） | Completeness |
| Archive | Select（取相关历史）+ Permission-awareness | Permission（别泄露未授权信息） |

这张表可直接当"上下文设计检查单"用：设计任一节点的上下文策略时，先定原语组合，再拿对应原则逐条过，最后确认团队当前成熟度是否撑得住这套玩法。

### 4.3 与第十八篇"简化四原则"对齐

第十八篇的四原则（约束最小化、Progressive Disclosure、接口优于示例、Reference 形态多样化）在本框架里各有归属：

- **约束最小化** → Parsimony 原则（都是"减法"）。
- **Progressive Disclosure** → Select + Isolate 原语（按需取、隔离装）。
- **接口优于示例** → Write/Select 的内容形态（用结构化接口而非自然语言示例作上下文）。
- **Reference 形态多样化** → Select 的取用对象扩展（代码/测试/mockup 都可被 Select）。

**关键洞察**：第十八篇的四原则是"产品实践者的直觉凝结"，本文的三层框架是"工程社区的零件库"。前者告诉我们"往哪走"，后者告诉我们"怎么走"。两者拼起来，Context Engineering 才从"一个好主意"变成"一套可培训、可审计、可演进的工艺"。

### 4.4 从 Files 阶段起步的最小可行实践（周一就能做）

框架容易被当成"等模型够强再玩"的奢侈品。其实在 Files 阶段，一个团队周一上午就能做四件零成本的事，把"五原则 + 四原语"落进日常：

1. **给 CONTEXT.md 做一次"五原则体检"**：逐条过 Completeness（有没有漏掉关键模块约定）、Parsimony（有没有堆了用不上的背景）、Freshness（架构描述是不是去年的）、Authority（和代码注释冲突时信谁）、Permission-awareness（有没有不小心写进密钥/客户数据）。多数团队的上下文文件，体检完能砍掉三成。
2. **把 RAG 从"全量检索"改成"Select + Compress"**：检索到相关片段后，先让模型压成要点摘要，再放进 context，而不是直接粘贴整段文档。这一步同时用上 Select 和 Compress，直接对抗 context rot。
3. **在 Execute 节点按 task Isolate**：每个子任务开独立会话或子 Agent 上下文，别把所有 task 的上下文混在一个窗口里互相污染。Superpowers 的 SDD 子 Agent、gstack 的并行 sprint 都是这个思路的最小化版本。
4. **建立"上下文复盘"习惯**：每次 Agent 犯傻，先问一句"是不是 context 的问题"——是漏了关键信息（Completeness）、装太满看漏了（Parsimony/context rot）、还是用了过期信息（Freshness）？把答案记进 Progress Ledger 之类的文件，失败就变成了上下文策略的养料。

这四步不依赖任何新工具，只依赖"开始用原语和原则当语言去描述问题"。当团队能用"这是 Select 没选对"而非"模型又抽风"来描述一次失败，Context Engineering 就已经从玄学变成了工程。

---

## 5. 结论

本文作为第十八篇的姐妹篇，把 Context Engineering 从"方向"补成了"施工图"：

**补完1：操作有四种原语。** Write / Select / Compress / Isolate 互不重叠，覆盖"生成、选取、压缩、隔离"全部基本动作。多数团队只用了 Select，而真实策略需要四者组合——gstack 是四原语用得最齐的样本。

**补完2：质量有五条原则。** Completeness / Parsimony / Freshness / Authority / Permission-awareness 是验收标准——尤其 Freshness、Authority、Permission-awareness 补上了原语未覆盖的"正确性"与"安全"维度。ECC 的 delivery-gate 正是原则落进流程约束的实例。

**补完3：演进有三阶段。** Files → Layer → Engine 是组织成熟度的路线图，并把本系列项目放在刻度上：mattpocock=Files，Superpowers=Files→Layer，ECC/gstack=Layer，Thariq=Engine 雏形。成熟度匹配现实，不强上 Engine。

**补完4：实战教训是物理约束。** context rot / needle-in-haystack（"lost in the middle"）证明"塞满会物理性降低注意力"——Context Engineering 的精髓是减法不是加法，与第十五篇"流程倾向膨胀"、第十八篇"认知负担"形成三重印证。本文给出五个反模式作为日常自查清单，并以 Archive 节点的前后对比示范"好上下文"长什么样。

**补完5：两层框架同构。** 本文"原语 × 原则 × 成熟度"与第十八篇"7节点 × 约束机制 × Context Engineering"同构——Context Engineering 自己内部也是三维的。前者给北极星，本文给零件库，合起来才是完整工艺；并给出"7节点上下文设计检查单"可直接复用。

需要收束的边界：Context Engineering 再重要，也只是流程的"第二轴"——它回答"用什么信息做"，不替代"做什么节点"（7节点）和"用什么控制"（约束机制）。三轴齐转，流程才完整。模型在演进，工具在演进，我们对"上下文"的理解也在从文件走向引擎——但"少即是多"这条，恐怕会一直是底色。

---

点击下方"**阅读原文**"进入我的演示网站。

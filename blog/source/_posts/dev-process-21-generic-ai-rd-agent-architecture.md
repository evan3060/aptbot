---
title: AI研发流程深度解析（二十一）：通用 AI 研发 Agent 架构总纲——定义、原则与落地
description: 把 1–20 篇对 Superpowers / OpenSpec / ECC / mattpocock / gstack / Thariq 的拆解收敛成一份模型无关的通用架构——三轴×五横切框架、Agent 运行时长什么样、原则手册、落地路径，以及可直接驱动后续 skill 创建的契约注册表速览。
tags:
  - 研发流程
  - Agent架构
  - Context Engineering
  - 架构文档
date: '2026-08-24'
categories:
  - AI编程实践
  - AI研发流程深度解析
lang: zh-CN
---

> 本文是「AI 研发流程深度解析」系列（1–20 篇）的收束与总纲。它把前面拆解的六套真实工作流收敛成一份**模型无关**的通用架构，既解释「为什么这样设计、优缺点、取舍」，也把定义、原则、范围沉淀到足以直接驱动后续 skill 创建的程度。同时，它也是一份**可查阅的工具文**——第六部分（工具箱）给出了节点操作卡、可直接套用的模板、决策树、排障手册与 ~21 个 skill 的契约速查，遇到具体问题时可跳去对照。纯契约级 spec 将作为独立篇章另出。

---

## 引言：为什么我们需要一份「通用」的 AI 研发流程

过去两年，AI 写代码的能力发生了质变。从 Claude 3 到 Claude 5，从 GPT-4 到 o 系列，单轮代码生成的可用率、长链路任务的完成度、对仓库级上下文的理解都在快速抬升。按常理，团队应该越来越轻松才对。

但现实是另一番景象：

- 同一个 agent，Demo 里惊艳，放进你的仓库就拉胯；
- 它改起代码很快，但改完你不敢合并——你根本说不清它动了哪里、为什么动；
- 需求一变形，它就把之前的设计推翻重来，技术债越积越厚；
- 你给了很长的上下文，它反而开始答非所问、漏看关键文件。

问题不在模型，而在**流程缺位**。模型负责「能不能做」，流程负责「做不做对、做不做得住、做不做得完」。1–20 篇我们逐一拆解了六套有代表性的工作流——Superpowers（行为塑造）、OpenSpec（Spec 即契约）、ECC（Agent 素材大全）、mattpocock-skills（小而可组合）、gstack（虚拟工程团队）、Thariq/Claude Code（Context Engineering 瘦身 80%）——以及它们背后的基准失真、Context 工程、衡量方法等议题。

本文的目标，是把这些分散的洞察收敛成一份**通用、模型无关**的 AI 研发 Agent 架构。它不绑定任何具体运行时（TRAE、Claude Code、Codex 皆可落地），但定义了：

1. **一套框架**：研发活动如何被结构化（三轴 × 五横切）；
2. **一个架构**：Agent 在运行时长什么样（角色、状态机、上下文流转、约束注入）；
3. **一本原则手册**：该做 / 不该做，以及反模式；
4. **一条落地路径**：从 MVP 到成熟度的演进，以及如何衡量「用对了没有」。

读到第五部分你会发现，这份文档本身就是后续「全套 skill 创建」的事实源——每个 skill 的名称、职责、接口都已在这里点明，纯契约级 spec 只是把它展开成机器可消费的形态。

---

## 第一部分 · 核心框架：三轴 × 五横切

先建立一个心智模型。把 AI 研发想象成一条**装配线**：

- 货物要依次经过若干**工位**（时序轴）；
- 每个工位有**质检关卡**，防止不良品流向下游（控制轴）；
- 而每个工位台面上**放什么材料、放多少**，决定了工人能不能看清、做不做得对（信息轴）。

三条轴**正交**：你可以单独调时序、单独调关卡、单独调材料，互不影响。在这三条轴之上，还有五条**横切原则**像「工厂守则」一样贯穿所有工位。

一句话定义：

> **一个完整的 AI 研发流程，是在时序轴（7 节点）上，用控制轴（分层约束机制）保证每个节点被认真执行，并用信息轴（Context Engineering）决定每个节点用什么上下文执行；三根轴正交，再叠加「正负正交 / 对抗性衡量 / 技术债追踪 / 简化纪律 / 模型能力适配」五条横切原则，形成一套可衡量、可简化、可演进的流程。**

### 1.1 轴一·时序：7 节点

```
Explore → Spec → Plan → Execute → Review → Verify → Archive
```

七个节点对应软件研发中最不可再分的活动：

| 节点 | 回答的问题 | 易错点 |
|---|---|---|
| **Explore** | 我们要改的世界现在长什么样？ | 在没读懂现状前就定方案 |
| **Spec** | 精确的意图与行为契约是什么？ | 意图模糊，直接开干 |
| **Plan** | 怎么拆成可执行的任务？ | 计划与 Spec 脱节 |
| **Execute** | 任务如何落地实现？ | 偏离计划、夹带私货 |
| **Review** | 实现是否符合意图？ | 只测能过的，忽略边界 |
| **Verify** | 真的达成了吗？ | 用 Demo 代替验证 |
| **Archive** | 如何闭环、留下可复用资产？ | 「later」永远不来，债务沉淀 |

**关键设计选择：不可跳过 ≠ 必须重度执行。** 这是 OpenSpec 提出的 *Enablers not Gates*（使能器而非门禁）。节点是「提醒你别漏掉这一步」，不是「每一步都要走重流程」。一个 typo 修复不需要完整 Plan；一次百万行级重构则每个节点都要认真。

由此引出**必要性分层**：
- **核心节点**（Spec / Execute / Review）有最低保障，任何规模都不能省；
- **重要节点**（Explore / Plan / Verify）按风险调节深度；
- **闭环节点**（Archive）在长期项目里价值最大——它把一次性产出变成可复用资产。

**两个经验上限**：步骤数 ≤ ~7、核心角色 ≤ ~3。一旦超过，协调成本陡增、责任模糊，流程本身开始制造 bug。

**Brownfield 特例**：在已有代码上工作，用 *Delta 机制*（只描述相对现状的变化）+「系统理解」子能力，避免每次都从零重建全局认知。

> **取舍**：固定骨架防止「agent 直接开干」的失控，但刚性门禁会拖慢琐碎改动——所以必须靠「使能器而非门禁」来兼顾。代价是你要为不同风险等级设计不同深度的节点执行方式，这本身就是一层复杂度。

### 1.2 轴二·控制：约束机制

时序轴告诉你「走哪些工位」，控制轴告诉你「怎么保证工位不被糊弄过去」。我们归纳出**四种范式**，分别来自被拆解的工作流：

| 范式 | 来源 | 核心思想 |
|---|---|---|
| 行为塑造 | Superpowers | 用 Skill + Rationalization 表把「好习惯」内化进 agent 行为 |
| Artifact 治理 | OpenSpec | 用可版本化的 Spec/Delta 作为共识契约 |
| Sprint 链式 | gstack | 把大目标拆成可并行、可验证的短链 |
| Interface Design | Thariq / Claude Code | 用稳定接口约束 agent 的输入输出边界 |

随模型 judgment 提升，最优范式会沿「行为塑造 → Sprint → Artifact → 接口契约」移动——但**不同节点适配不同范式**，不存在唯一解。

更关键的是**三层强制**，它决定约束「靠谁落地」：

- **L1 机械化检查**（hook，100% 触发，fail closed）：格式、构建、测试、lint、交付门禁。机器能判定的，绝不靠人。
- **L2 行为塑造**（skill，50–80% 触发）：Rationalization 表、安全边界、懒惰阶梯。靠「让 agent 自我对照」来提升概率。
- **L3 人工 GATE**（Plan 后方向决策 + Commit 前质量确认）：高风险变更用对抗式人工评审兜底。

**最重要的纪律**：质量保障必须放进 agent **实际遵循的结构**（checklist / diagram / 表格），只写进 prose（自然语言段落）会被整段跳过。这是 1–20 篇里反复出现的血泪教训——人写进散文的约束，agent 几乎从不执行。

> **取舍**：层数越多越安全，但摩擦越大、速度越慢。正确做法是**按风险匹配层数**：低风险走 L1 即可，高风险叠加 L2/L3。不要一刀切全上，也不要为省事全砍。

### 1.3 轴三·信息：Context Engineering（第二轴）

即便时序与控制都完美，如果 agent 在某个节点**被饿死（上下文不足）或被淹没（上下文过载）**，结果照样崩。因此 Context Engineering 不是「写 prompt 的技巧」，而是与七节点**正交**的第二根轴。

它自身也是三维：

- **操作层（原语）**：`Write / Select / Compress / Isolate`——多数团队只用了 `Select`（挑文件），其余三个才是杠杆。
- **质量层（原则）**：`Completeness / Parsimony / Freshness / Authority / Permission-awareness`——完整但不冗余、新鲜、来源可信、权限意识。
- **演进层（成熟度）**：`Files → Layer → Engine`——从「把文件丢给 agent」到「分层动态供给」到「自动记忆引擎」。mattpocock 停留在 Files，Superpowers 在 Files→Layer，ECC/gstack 在 Layer，Thariq/Claude Code 是 Engine 雏形。

**最反直觉的洞察：Context Engineering 的精髓是减法不是加法。** 学界与工业界都验证了 *context rot / lost in the middle*：上下文越长，模型对中段信息的注意力物理性下降。把 20 个文件一股脑塞进去，效果往往不如精准给 3 个。

**实战四原则**：约束最小化、Progressive Disclosure（渐进披露，按需展开）、接口优于示例、Reference 形态多样且越具体越好（代码 > 测试 > mockup > spec > 自然语言）。

> **取舍**：动态、按需的上下文供给（Layer/Engine）效果好，但实现成本高、可靠性待验证；静态全量（Files）简单可靠但易触发 context rot。成熟度演进不是「越高级越好」，而是「匹配你当前的工程能力与风险」。

### 1.4 横切一 · 正负正交：AI 不该做什么

正向流程定义「做什么」，但光有正向不够。Ponytail 分析揭示了一个常被忽略的维度：**负面约束**——明确告诉 agent「不做什么」。懒惰阶梯（不对方案过度投入）+ 安全边界（不对安全疏忽）共同构成「懒惰但不疏忽」的张力：对方案懒惰、对理解不懒惰、对安全不疏忽。

正负两条线**正交、缺一不可**：只有正向，agent 会过度设计；只有负面，agent 寸步难行。

### 1.5 横切二 · 衡量必须对抗性，且外部基准不可信

这是第 19 篇的核心警告。SWE-Bench Verified 动辄 70%+ 的通过率，到 SWE-Bench Pro（41 个企业仓库 / 1865 个任务）跌到 <45%，到私有子集 GPT-5 仅 14.9%；Saving 通过 issue 变异把 SWE-Bench 高估了 >50%。根因是四类失真：单轮坍缩、公开数据泄漏、微任务掩盖长链路、赛事激励错位。

结论：**外部基准只能看趋势，不能当验收**。真正可信的是**内部评测五步**：`Collect / Curate / Specify / Harness / Iterate`——收集你自己的真实任务、精选、写清验收、做成可执行 harness、持续迭代。衡量要**设计来证伪**：同 agent 基线、控制组、最简替代、独立测安全、诚实发布局限。「通过/不通过 + 具体问题」优于评分阈值。

### 1.6 横切三 · 技术债双轨追踪

「later 不变成 never」需要机制。spec 级用 Delta 机制（OpenSpec）记录意图漂移；代码级用 `ponytail:` 注释 + 债务台账记录临时妥协。两者都解决同一个问题：让债务可见、可还。

### 1.7 横切四 · 简化是流程设计第一原则

任何约束的添加都应附带一条 eval 基线，并定期评估能否删除；约束须有**唯一归属地**，不重复定义。可工具化（如 `claude doctor` 思路）定期体检流程本身是否臃肿。

### 1.8 横切五 · 模型能力适配

模型越强，流程越可简化；但流程**不能弥补能力性不足**（业务风险判断、跨 task 的结构性思考）。在能力拐点（如 Claude 3→5）可删掉约 80% 的冗余约束——但要守住边界：对**已内化 / 能力性已足**的约束要瘦身，对**业务风险 / 安全 / 机械步骤**不可简化。

### 1.9 已知边界

基于第 17 篇的诚实结论，这套框架**已知适用**于中小型到大型变更（Bun 百万行重写验证过），多 AI 并行时协调者必需，测试体系是 Verify 的基础设施。**仍未解决**：风险等级由谁判定（agent 误判 vs 用户低估）、纯 Markdown 约束的遵守度、spec 腐化检测、手动 Delta 的可持续性、跨模型审查成本、context 恢复的定量数据。它「当前最优」，不是「完成态」。

### 1.10 约束目录（L1/L2/L3 速查）

把「三层强制」落成可照做的清单：

**L1 机械化（hook，fail closed，100% 触发，agent 无法绕过）**
- 格式：frontmatter / lint / 命名规范
- 构建：项目构建命令退出码 0
- 测试：单测 + 集成测试全绿
- 交付门禁：禁止直推主分支、必须 PR、必须过 CI

**L2 行为塑造（skill，进入节点激活，agent 自我对照）**
- Rationalization 表：每个关键决策点列出「我为什么不做 X」
- 安全边界：不读密钥、不改权限、不联网未授权
- 懒惰阶梯：不提前优化、不过度设计

**L3 人工 GATE（仅高风险点）**
- Plan 后：方向 / 范围 / 拆解确认
- Commit 前：质量 + 意图一致性确认

---

## 第二部分 · Agent 架构长什么样

框架是「该有什么」，架构是「运行时怎么转」。

### 2.1 角色模型：Coordinator + Specialists

```
                    ┌──────────────┐
   用户意图 ───────▶ │ Coordinator  │ （编排者：定序、派活、回收、兜底）
                    └──────┬───────┘
        ┌──────────┬──────┼───────┬──────────┐
        ▼          ▼      ▼       ▼          ▼
   [Explore]  [Spec]  [Plan]  [Execute]  [Review]  ... （节点 Specialist）
        ▼          ▼      ▼       ▼          ▼
              [BehaviorShaping] [ArtifactGovernance] [SprintChaining] [InterfaceDesign] （控制 Specialist）
        ▼
   [ContextManager] （信息 Specialist：按节点供给/裁剪上下文）
        ▼
   [MeasurementHonesty] [TechDebtTracking] [NegativeConstraint] [SimplificationDiscipline] （横切 Specialist）
```

Coordinator 不亲手写代码，它负责**定序、派活、回收产物、在异常时兜底**；真正的活由各类 Specialist 干。这借鉴了 gstack 的「虚拟工程团队」与 Superpowers 的子代理思想——把一个人脑干不完的协调工作显式化。

> **取舍**：多一层 Coordinator 增加延迟与复杂度，但换来可并行、可审计、可回退。单 agent 小任务可以不要 Coordinator；一旦涉及多 agent 并行或长链路，Coordinator 从「可选项」变成「必需项」。

### 2.2 执行生命周期：状态机

```
[Start]
   │
   ▼
Explore ──▶ Spec ──▶ Plan ──▶ [负面过滤网] ──▶ Execute
                                                │
                                    ┌───────────┴───────────┐
                                    ▼                       ▼
                                 Review ──▶ Verify ──▶ Archive ──▶ [End]
                                    │           │
                                    └─ 不通过 ──┴──▶ 回到对应节点（带诊断）
```

每个节点有**进入条件、产物、退出条件**。例如 Spec 的进入条件是「Explore 已产出系统理解」，产物是「行为契约」，退出条件是「契约被 Coordinator 与用户确认」。这样每个节点都可被独立验证、独立重试。

### 2.3 上下文与状态流转

节点之间传递的不是「整段对话」，而是**结构化 artifacts**（Spec 文档、Plan 列表、Diff、测试报告）。ContextManager 在每个节点进入时，按 *Progressive Disclosure* 注入刚好够用的上下文——Explore 阶段给全局地图，Execute 阶段只给当前任务相关文件，Review 阶段给 Diff + 验收标准。

### 2.4 约束注入机制

三层约束如何「透传」到每个节点：
- **L1 机械化**：由 hook 在节点退出时自动跑，fail closed，agent 无法绕过；
- **L2 行为塑造**：由对应 Skill 在进入节点时激活，agent 在结构中自我对照；
- **L3 人工 GATE**：仅在 Plan 后、Commit 前两个高风险点插入，由人拍板。

### 2.5 编排决策：何时并行、何时串行

无依赖的 task 可并行派给多个 Specialist（如 gstack 的并行 sprint）；共享同一文件的 task 必须串行；跨节点的依赖链必须串行。Coordinator 在派活前做依赖分析，这是它存在的核心理由之一。

### 2.6 失败 · 熔断 · 回退

继承工程界的熔断机制：同一 task 连续 N 次不可修复失败 → 标记 failed、记录依赖、切换无依赖 task、其余完成后再回来修。模型能力边界内的失败走重试，能力外的失败（如需要业务判断）及时交人工，而不是空转。

---

## 第三部分 · 原则手册（该做 / 不该做 + 反模式）

把上面的框架压成可贴墙的手册。

**三层约束**
- ✅ 机器能判定的（格式/构建/测试），用 L1 hook 兜死，绝不靠人。
- ✅ 行为类约束写进 checklist / diagram，让 agent 实际对照，不写进散文。
- ✅ 高风险变更在 Plan 后 + Commit 前各设一道人工 GATE。
- ❌ 反模式：把质量保障写进 prose 段落（agent 会跳过）；全量门禁一刀切（拖死琐碎改动）；无 GATE 直接合并大改。

**Context Engineering 五原则**
- ✅ Completeness：关键事实不缺；Parimony：无关信息不堆；Freshness：用最新状态；Authority：来源可信优先；Permission-awareness：不越权。
- ✅ 默认做减法：先想「能拿掉什么」，再想「要加什么」。
- ✅ Reference 越具体越好：给代码/测试，胜过给自然语言描述。
- ❌ 反模式：Context Dumping（全塞）；只 Select 不 Compress/Isolate（中段丢失）；Stale Context（用旧状态决策）；Authority Clash（多个矛盾来源）；Permission Leak（暴露越权信息）。

**五横切**
- ✅ 正负都要有：正向定义做什么，负面定义不做什么。
- ✅ 衡量设计来证伪，内部评测五步，诚实发布局限。
- ✅ 技术债双轨（spec 级 Delta + 代码级注释/台账）。
- ✅ 定期 doctor 流程本身，删掉可删的约束。
- ✅ 随模型能力上移而瘦身，但守住业务/安全/机械步骤。
- ❌ 反模式：拿外部基准当验收；「later」不记账；为省事全砍约束；在能力拐点后仍背负 80% 冗余。

---

## 第四部分 · 怎么用：落地路径与衡量

### 4.1 演进路径（不要一次到位）

```
MVP ──▶ 加 CE 原语 ──▶ 加横切 ──▶ 成熟度演进
 │            │            │            │
 7 节点     Write/Select  衡量/技术债    Files→Layer→Engine
 + L1/L3    /Compress/    /负面约束     按能力匹配
            Isolate       /简化纪律
```

- **阶段 0（MVP）**：先把 7 节点 + L1 机械化 + L3 关键 GATE 跑通。哪怕没有花哨的 CE 和横切，你已经比「直接开干」强一个量级。
- **阶段 1**：引入 CE 四原语，尤其是 `Compress` 与 `Isolate`，解决 context rot。
- **阶段 2**：补上横切——内部评测、技术债台账、负面约束、定期简化。
- **阶段 3**：按团队工程能力向 Layer / Engine 成熟度演进，并随模型能力上移持续瘦身。

对应各项目的落点谱系：mattpocock=Files，Superpowers=Files→Layer，ECC/gstack=Layer，Thariq=Engine 雏形。**匹配现实，不强上高级形态。**

### 4.2 不同团队如何裁剪

- **个人 / 小脚本**：MVP 即可，节点可极简，Archive 可省。
- **中小功能开发**：MVP + CE 原语，Spec/Review 不能省。
- **大型 / 长期项目**：全程 + 横切 + Coordinator 并行，Archive 价值最大。
- **多 agent 并行**：Coordinator 必需，依赖分析前置。

### 4.3 如何衡量「用对了没有」

不要只看「agent 写了多少代码」。用对抗性指标：
1. **返工率**：同一个意图是否需要多次重做？（高 = Spec/Plan 没到位）
2. **可合并信心**：你能否不看 diff 就说清它改了什么？（低 = Archive/Review 缺失）
3. **真实任务通过率**：内部评测 harness 的通过/不通过 + 具体问题，而非外部基准分数。
4. **技术债增速**：`ponytail:` 注释与台账是在减少还是堆积？
5. **约束 ROI**：每条 L2/L3 约束是否还在拦住真问题？用 doctor 定期清退失效约束。

---

## 第五部分（参考）· 范围、边界与 skill 契约注册表速览

### 5.1 适用范围
中小型到大型代码变更；单 agent 到多 agent 并行；Greenfield 与 Brownfield（后者用 Delta）。测试体系是 Verify 的基础设施。

### 5.2 非目标（本架构不覆盖）
- 组织级流程（敏捷/Scrum/OKR 等人员协同）；
- CI/CD、部署、运维的具体实现；
- 绑定某一模型厂商的私有能力；
- 具体业务领域知识（由项目自身提供）。

### 5.3 已知未解问题
风险等级由谁判定、纯 Markdown 约束的遵守度、spec 腐化检测、手动 Delta 的可持续性、跨模型审查成本、context 恢复的定量数据。

### 5.4 skill 契约注册表速览（驱动后续创建）

以下 ~21 个 skill 是这套架构的可执行形态。每个仅列「名称—职责—关键接口」，完整契约见后续纯 spec 篇章。

**节点 skill（7）**
| Skill | 职责 | 关键接口 |
|---|---|---|
| Explore | 建立系统理解与现状地图 | → Spec（提供现状） |
| Spec | 产出精确行为契约 | ← Explore，→ Plan |
| Plan | 拆解为可执行 task | ← Spec，→ Execute |
| Execute | 落地实现，不夹带 | ← Plan，→ Review |
| Review | 对照意图审查 | ← Execute，→ Verify |
| Verify | 验证真实达成 | ← Review，→ Archive |
| Archive | 闭环 + 沉淀资产 | ← Verify，→ 复用 |

**控制 skill（4）**
| Skill | 职责 | 关键接口 |
|---|---|---|
| BehaviorShaping | 行为塑造（Rationalization/安全边界） | 激活于各节点 L2 |
| ArtifactGovernance | Spec/Delta 治理 | 贯穿 Spec/Archive |
| SprintChaining | 拆链与并行编排 | 协作 Coordinator |
| InterfaceDesign | 输入输出边界约束 | 约束 Execute/Review |

**Context Engineering skill（5）**
| Skill | 职责 | 关键接口 |
|---|---|---|
| ContextWrite | 写/沉淀上下文 | ContextManager |
| ContextSelect | 选相关上下文 | ContextManager |
| ContextCompress | 压缩冗余 | ContextManager |
| ContextIsolate | 隔离/聚焦 | ContextManager |
| ContextManager | 按节点供给裁剪 | 编排于全链路 |

**横切 skill（4）**
| Skill | 职责 |
|---|---|
| MeasurementHonesty | 内部评测五步、对抗性衡量 |
| TechDebtTracking | spec 级 + 代码级双轨台账 |
| NegativeConstraint | 负面约束（懒惰阶梯 + 安全边界） |
| SimplificationDiscipline | 流程 doctor、约束 ROI 清退 |

**编排 skill（1）**
| Skill | 职责 |
|---|---|
| Coordinator / WorkflowEngine | 定序、派活、回收、依赖分析、熔断兜底 |

---

## 第六部分 · 工具箱（可直接查阅的实战手册）

> 本部分怎么用：遇到具体问题，按下面的「问题 → 去哪查」定位。
> - 某个节点该怎么做、产出长啥样 → 6.1 / 6.2
> - 该用轻流程还是重流程、该上几层约束 → 6.3
> - 想看一个完整跑通的样例 → 6.4
> - agent 又翻车了，对症找原因 → 6.5
> - 要写 / 要排查某个 skill 的接口 → 6.6
> - 怎么量化「用对了没有」 → 6.7

### 6.1 七节点操作卡（照做即可）

**Explore（探索）**
- 进入：收到任务
- 做：读相关文件 / 测试 / 调用图；产出「系统理解」= 现状地图 + 关键约束 + 风险点
- 退出：能回答「我们要改的世界现在长什么样」
- 上下文配方：全局地图（目录树、关键模块、依赖），不深入实现细节
- 翻车点：没读完现状就定方案 → 在错误假设上建楼

**Spec（规格）**
- 进入：Explore 已完成
- 做：把意图写成行为契约（见 6.2 模板）
- 退出：契约被 Coordinator 与用户确认
- 上下文配方：系统理解 + 用户意图 + 同类实现参考
- 翻车点：意图模糊直接开干 → 后续反复返工

**Plan（计划）**
- 进入：Spec 已确认
- 做：拆成带依赖 / 风险 / 预估的任务列表
- 退出：能回答「先做什么、哪些可并行」
- 上下文配方：Spec + 系统理解中的相关模块
- 翻车点：计划与 Spec 脱节 → 执行偏航

**Execute（执行）**
- 进入：Plan + L3 GATE 通过
- 做：按 task 落地，不夹带 Spec 外改动
- 退出：代码 Diff 完成、本地构建通过
- 上下文配方：仅当前 task 相关文件（Isolate）+ 验收标准
- 翻车点：夹带私货、偏离计划 → Review 阶段暴露

**Review（审查）**
- 进入：Execute 完成
- 做：对照 Spec 验收，查是否夹带、Diff 是否最小
- 退出：给出「通过 / 打回（带诊断）」
- 上下文配方：Diff + Spec 验收标准
- 翻车点：只测能过的，忽略边界 → Verify 才爆

**Verify（验证）**
- 进入：Review 通过
- 做：跑真实验证（测试 / harness / 人工抽查），非 Demo
- 退出：实测达成 Spec 验收
- 上下文配方：验收标准 + 测试体系
- 翻车点：用 Demo 代替验证 → 上线才爆

**Archive（归档）**
- 进入：Verify 通过
- 做：写闭环摘要 + 沉淀复用资产 + 记债务（见 6.2 模板）
- 退出：资产可检索、债务可见
- 上下文配方：全链路产物
- 翻车点：「later」永远不来 → 债务沉淀

### 6.2 可直接套用的模板

**Spec 模板**
```markdown
# Spec: <功能名>
## 意图
- 一句话：<...>
- 用户故事：作为 <角色>，我想 <能力>，以便 <价值>

## 行为契约
- 给定 <前置条件>
- 当 <动作>
- 则 <可观测结果>

## 非目标（明确不做什么）
- <...>

## 验收标准（可测）
- [ ] <可观测、可断言的条件>

## 风险与开放问题
- <...>

## Delta（Brownfield：相对现状的变化）
- <只描述增量，不重述全局>
```

**Plan 模板**
```markdown
# Plan: <功能名>
## 任务列表
- [ ] T1 <描述>          依赖: -    风险: 低  预估: S
- [ ] T2 <描述>          依赖: T1   风险: 中  预估: M
- [ ] T3 <描述>          依赖: -    风险: 低  预估: S

## 执行顺序与并行性
- 可并行: T1, T3
- 串行:   T2 → T4

## 风险分级 → 约束层数
- T2（中）: L1 + L2
- T4（高）: L1 + L2 + L3
```

**Rationalization 表（L2 行为塑造）**
```markdown
| 我想做的「偷懒」 | 为什么这其实是偷懒 | 替代做法 |
|---|---|---|
| 跳过测试直接合并 | 违反 Review/Verify | 先跑 harness 再合并 |
| 顺手重构无关代码 | 夹带私货、扩大 Diff | 另开 Spec 处理 |
```

**ponytail 注释格式（代码级债务）**
```python
# ponytail:temp 2026-08-24 为赶上线硬编码，TODO 抽到配置 env.MAX_RETRY
# ponytail:risk 2026-08-24 此处未处理并发，已知有竞态，待 T-xxx 修复
```

**Review 清单**
```markdown
- [ ] 实现是否覆盖 Spec 全部验收？
- [ ] 是否夹带了 Spec 外的改动？
- [ ] Diff 是否最小、可读？
- [ ] 是否引入新的 ponytail 债务？如有，是否入账？
- [ ] 边界 / 异常路径是否被覆盖？
```

**Verify harness 最小骨架**
```bash
# 内部评测五步：Collect → Curate → Specify → Harness → Iterate
collect()  { # 收集你自己的真实任务 }
curate()   { # 精选，去掉噪音 }
specify()  { # 写清可断言的验收 }
harness()  { # 可执行：给定输入，断言输出 }
iterate()  { # 持续跑、持续修 }

# 一次运行：通过/不通过 + 具体问题，而非分数
```

**Archive 模板**
```markdown
# Archive: <功能名>
## 改动摘要（一句话说清改了什么）
- <...>
## 复用资产
- <脚本 / 模式 / 文档链接>
## 技术债台账
- <ponytail 引用 + 还款计划>
## 经验（下次怎么更快）
- <...>
```

### 6.3 决策树（照着选）

**风险分级 → 节点深度**
```
改动规模?
├─ typo / 配置            → 核心节点即可，Explore/Plan 极轻量
├─ 单文件功能            → Spec + Execute + Review 必做，Plan 轻量
├─ 多文件 / 跨模块       → 全节点，Plan 认真
└─ 架构级 / 百万行       → 全节点 + Coordinator + 横切 + 并行
```

**约束层数选择**
```
风险低 → 仅 L1
风险中 → L1 + L2
风险高 → L1 + L2 + L3（Plan 后 + Commit 前两道 GATE）
```

**上下文供给成熟度**
```
能列全相关文件?        → 能 → Files
能分层、按需动态供给?  → 能 → Layer
能自动记忆 / 检索?     → 能 → Engine
否则退回上一档（不强行上高级形态）
```

**该不该写新 skill**
```
已有 skill 覆盖同样职责?  → 是 → 复用，不新建
同样需求出现 < 3 次?      → 是 → 先用现有流程
能独立触发、边界清晰?    → 是 → 写新 skill
```

### 6.4 一个走完全流程的实例

**场景**：给博客每篇文章自动显示「预估阅读时长」。

- **Explore**：读 `source/_posts` 结构与 frontmatter，发现生成在 `hexo generate` 阶段可做；现有脚本无字数统计。产出系统理解。
- **Spec**：意图=每篇渲染出分钟数；行为契约=给定正文，输出 `字数/300` 分钟，写入 frontmatter `reading_time`；非目标=不改主题样式；验收=抽查 3 篇分钟数合理。
- **Plan**：T1 写字数统计函数（依赖 -，低）；T2 注入 frontmatter（依赖 T1，中）；T3 模板显示（依赖 T2，低）。可并行 T1、T3。
- **Execute**：按 Plan 实现。T2 顺手改了日期格式 → 被 Review 打回。
- **Review**：对照 Spec，发现夹带 → 回退日期改动，仅保留 reading_time。
- **Verify**：跑 `hexo generate`，抽查 3 篇分钟数合理，无报错。
- **Archive**：摘要「新增阅读时长」+ 复用（字数函数）+ 债务（无）+ 经验（钩子时机在 generate 后）。

### 6.5 排障手册（症状 → 原因 → 修复）

| 症状 | 可能原因 | 修复 |
|---|---|---|
| 改完不敢合并 | Review / Archive 缺失 | 强制 Review 清单 + Archive 摘要 |
| 需求一变形就推翻设计 | Spec 不稳固 / 无 Delta | 加固 Spec + 用 Delta 记录漂移 |
| 上下文越长越答非所问 | context rot（中段丢失） | Compress / Isolate，按需供给 |
| 同样错误反复犯 | 无内部评测 harness | 建 Collect→Iterate 五步 |
| 流程越来越慢 | 约束堆积无 ROI | 定期 doctor，清退失效约束 |
| 大改直接合并无兜底 | 缺 L3 GATE | Plan 后 + Commit 前设 GATE |
| 多 agent 互相踩文件 | 缺 Coordinator / 依赖分析 | 引入 Coordinator，依赖前置 |
| 外部基准分数高但实战拉胯 | 基准失真 | 内部评测五步，不拿基准当验收 |

### 6.6 skill 契约速查（驱动后续创建）

每个 skill 给出「触发 / 输入 / 输出 / 副作用 / 依赖」，可直接照此落地。

**节点 skill（7）**
| Skill | 触发 | 输入 | 输出 | 副作用 | 依赖 |
|---|---|---|---|---|---|
| Explore | 收到任务 | 任务 + 仓库 | 系统理解文档 | 写 Explore 笔记 | ContextSelect |
| Spec | Explore 完成 | 系统理解 + 意图 | Spec 行为契约 | 更新 spec 库 | Explore, ArtifactGovernance |
| Plan | Spec 确认 | Spec | 任务列表 + 依赖图 | — | Spec, SprintChaining |
| Execute | Plan + GATE | task | 代码 Diff | 代码变更 / 可能 ponytail | Plan, BehaviorShaping, ContextManager |
| Review | Execute 完成 | Diff + Spec | 审查结论 | — | Spec, NegativeConstraint |
| Verify | Review 通过 | 实现 + 验收 | 验证报告 | — | MeasurementHonesty, 测试体系 |
| Archive | Verify 通过 | 全链路产物 | 闭环摘要 + 资产 | 债务台账更新 | TechDebtTracking, ArtifactGovernance |

**控制 skill（4）**
| Skill | 触发 | 输入 | 输出 | 副作用 | 依赖 |
|---|---|---|---|---|---|
| BehaviorShaping | 进入各节点 L2 | 当前节点 + 决策 | Rationalization 对照 | — | — |
| ArtifactGovernance | Spec / Archive | 变更 | 版本化 Spec / Delta | spec 库变更 | — |
| SprintChaining | Plan 阶段 | 目标 | 可并行链 | — | Coordinator |
| InterfaceDesign | Execute / Review | IO 定义 | 边界约束 | — | — |

**Context Engineering skill（5）**
| Skill | 触发 | 输入 | 输出 | 副作用 | 依赖 |
|---|---|---|---|---|---|
| ContextWrite | 需沉淀 | 知识 | 上下文资产 | 写库 | — |
| ContextSelect | 节点进入 | 节点 + 仓库 | 相关上下文集 | — | — |
| ContextCompress | 过载 | 上下文 | 压缩后上下文 | — | ContextSelect |
| ContextIsolate | 需聚焦 | 上下文 | 聚焦集 | — | ContextSelect |
| ContextManager | 全链路 | 节点状态 | 按节点供给 | — | Select/Compress/Isolate/Write |

**横切 skill（4）**
| Skill | 触发 | 输入 | 输出 | 副作用 | 依赖 |
|---|---|---|---|---|---|
| MeasurementHonesty | Verify / 定期 | 任务 + 实现 | 评测报告 | — | 测试体系 |
| TechDebtTracking | Archive / 提交 | 变更 | 债务台账 | 台账更新 | — |
| NegativeConstraint | 各节点 | 决策 | 负面过滤网结果 | — | BehaviorShaping |
| SimplificationDiscipline | 定期 | 流程定义 | 清退建议 | — | — |

**编排 skill（1）**
| Skill | 触发 | 输入 | 输出 | 副作用 | 依赖 |
|---|---|---|---|---|---|
| Coordinator / WorkflowEngine | 任务开始 | 用户意图 | 编排结果 + 产物 | 派活 / 熔断 / 兜底 | 全部 Specialist |

### 6.7 指标怎么算

不要只看「写了多少代码」。用可计算的对抗性指标：

1. **返工率** = 重做次数 ÷ 总任务数。高 → Spec / Plan 没到位。
2. **可合并信心** = Archive 摘要能被外人准确复述的比例（抽查）。低 → Review / Archive 缺失。
3. **真实通过率** = 内部 harness 通过数 ÷ 总任务数。用「通过 / 不通过 + 具体问题」，不报分数。
4. **技术债增速** =（新增 ponytail − 已还）÷ 周期。为负才健康。
5. **约束 ROI** = 被拦住的真问题数 ÷ 约束条数。定期 doctor 清退 ROI 趋零的约束。

内部评测 harness 骨架见 6.2「Verify harness 最小骨架」：Collect → Curate → Specify → Harness → Iterate，设计来证伪而非证明。

---

## 附录

### A. 术语表
- **节点（Node）**：研发活动中不可再分的一环（如 Spec）。
- **使能器而非门禁（Enablers not Gates）**：节点提醒别漏步，但不强制重流程。
- **Delta 机制**：只描述相对现状的变化，适配 Brownfield。
- **Context rot / lost in the middle**：长上下文导致中段注意力下降。
- **Progressive Disclosure**：按需渐进披露上下文。
- **Rationalization 表**：让 agent 自我对照理由、防止合理化偷懒的结构。

### B. 文章 → 概念 可追溯矩阵
| 篇 | 贡献的核心概念 |
|---|---|
| 1 | 热门研发流程概览 |
| 2 | Superpowers：Skill 即行为塑造（L2 范式） |
| 3 | OpenSpec：Spec 即契约、Delta、Enablers not Gates |
| 4 | ECC：Agent 素材大全、Layer 成熟度 |
| 5 | mattpocock：小而可组合、Files 成熟度 |
| 6 | gstack：虚拟工程团队、Sprint 链式、并行 |
| 7 | 横向对比与流程体系（7 节点雏形） |
| 8–13 | 七节点逐一定义（Explore…Archive） |
| 14 | 综合总结：全面轻量流程方案 |
| 15 | 衡量判断标准与迭代（对抗性衡量） |
| 16 | Bun Zig→Rust 案例检视 |
| 17 | Ponytail 懒惰约束 → 正负正交、最终结论、已知边界 |
| 18 | Context Engineering：Thariq 瘦身 80%、Interface Design 范式 |
| 19 | Agent 评估基准失真、内部评测五步 |
| 20 | CE 学术框架：原语 × 原则 × 成熟度 |
| 21 | 本篇：通用架构总纲（三轴 × 五横切） |

### C. 变更记录
- 2026-08-24 v1.0：基于 1–20 篇收敛出通用架构总纲（读者向），含框架、架构、原则手册、落地路径与 skill 注册表速览。纯契约级 spec 待另出。

---

*本文第六部分已把 ~21 个 skill 落成可直接照做的契约速查（触发 / 输入 / 输出 / 副作用 / 依赖）。下一篇（纯 spec 篇章）将把这份速查进一步展开为固定 schema 的完整定义，作为直接驱动 skill 创建的事实源。*

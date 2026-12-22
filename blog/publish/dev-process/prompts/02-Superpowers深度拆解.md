# AI研发流程深度解析（二）：Superpowers深度拆解——Skill即行为塑造

## 文章内文主图提示词

设计一张现代企业级中文流程图信息图。
主题：Superpowers的Skill行为塑造架构与14skill线性链。
整体布局：顶部Skill文件结构图（SKILL.md + supporting-files + references/ + scripts/ + implementer-prompt.md + task-reviewer-prompt.md），标注YAML Frontmatter只描述"何时触发"。中间核心是14个skill构成的线性链：brainstorming → writing-plans → using-git-worktrees → test-driven-development → subagent-driven-development → requesting-code-review → verification-before-completion → systematic-debugging → receiving-code-review → finishing-a-development-branch。每个skill下方标注关键机制：HARD-GATE、Iron Law（RED→GREEN→REFACTOR）、Fresh Subagent per task、Reviewers are read-only。底部三个核心设计原则：Description Trap（description只描述触发条件）、Rationalization表（预判agent借口）、File Handoffs（artifact通过文件传递不污染context）。
整体风格：Figma UI 风格，蓝白科技风，扁平化矢量图标，细边框卡片，微阴影，浅灰背景，科技感网格纹理。配色：白色背景，蓝色主色调，红色错误路径，绿色成功路径，深蓝文字。从左到右事件流转，三层重试叠加。画面质量：超高分辨率，专业 PPT 级视觉。size: 1024x1024

## 公众号主图提示词

设计一张微信公众号封面主图。
主题：AI研发流程深度解析（二）：Superpowers深度拆解——Skill即行为塑造
内容：以一个Markdown文档图标为核心，向外辐射出14个skill节点，形成一条线性链。每个skill节点用小圆点表示，链条从"brainstorming"延伸到"finishing-a-development-branch"。核心圆中标注"Skill即行为塑造"，链条上方标注"HARD-GATE"和"Iron Law"两个关键约束。整体呈现"纯Markdown驱动agent行为"的概念。
根据以上文章内容的概念生成一张公众号的主图：size: 2368x1008   主图符合文章特点，作为文章的主图展示； 图片是要在手机上横向展示，要求： 现代科技企业风，浅色色背景，浅蓝色主色调，极强逻辑性， 高度概括化，概念化，有设计感， 适合产品展示、浅色背景，浅蓝色主色调，Figma UI 风格，蓝白科技风，只允许出现少量文字

# AI研发流程深度解析（十一）：Execute节点——从任务到实现

## 文章内文主图提示词

设计一张现代企业级中文流程图信息图。
主题：Execute节点的五项目对比——从任务到代码实现。
整体布局：左侧输入端是"任务序列"清单。中间核心是五种Execute机制并行展示：Superpowers（SDD：Fresh Subagent per task，File Handoffs，Progress Ledger，Model Selection cheap/standard/capable，DONE/DONE_WITH_CONCERNS/NEEDS_CONTEXT/BLOCKED四状态，Reviewers read-only）、OpenSpec（/opsx:apply简单执行，无subagent隔离）、ECC（subagent委托执行，67个专门化agent）、mattpocock（TDD红绿循环，用户主导执行）、gstack（/build由plan产出驱动，多角色协作）。每条标注TDD强制性（Superpowers Iron Law最强→gstack较弱）和subagent隔离程度（Superpowers fresh per task→OpenSpec无隔离）。右侧输出端是"代码实现+commits"，标注"context管理：File Handoffs不污染controller context"。底部标注关键教训：compaction后丢失进度曾导致重新dispatch整个已完成task序列。
整体风格：Figma UI 风格，蓝白科技风，扁平化矢量图标，细边框卡片，微阴影，浅灰背景，科技感网格纹理。配色：白色背景，蓝色主色调，红色错误路径，绿色成功路径，深蓝文字。从左到右事件流转，三层重试叠加。画面质量：超高分辨率，专业 PPT 级视觉。size: 1024x1024

## 公众号主图提示词

设计一张微信公众号封面主图。
主题：AI研发流程深度解析（十一）：Execute节点——从任务到实现
内容：以一个TDD红绿循环图标为核心——红色圆（RED失败测试）→绿色圆（GREEN最小实现）→蓝色圆（REFACTOR重构）形成循环。循环中央标注"Iron Law"。周围有5个小图标代表5个项目的执行方式。整体呈现"从任务到代码实现"的执行过程。
根据以上文章内容的概念生成一张公众号的主图：size: 2368x1008   主图符合文章特点，作为文章的主图展示； 图片是要在手机上横向展示，要求： 现代科技企业风，浅色色背景，浅蓝色主色调，极强逻辑性， 高度概括化，概念化，有设计感， 适合产品展示、浅色背景，浅蓝色主色调，Figma UI 风格，蓝白科技风，只允许出现少量文字

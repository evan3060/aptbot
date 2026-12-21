# AI研发流程深度解析（十三）：Archive节点——从完成到闭环

## 文章内文主图提示词

设计一张现代企业级中文流程图信息图。
主题：Archive节点的五项目对比——从完成到闭环。
整体布局：左侧输入端是"确认通过的代码变更"。中间核心是五种Archive机制并行展示：Superpowers（finishing-a-development-branch：验证测试→检测环境→四选项菜单[merge/PR/keep/discard]→Provenance-based cleanup→worktree清理，不处理spec归档）、OpenSpec（Delta合并机制：changes/提案→archive合并→specs/更新，change归档到changes/archive/YYYY-MM-DD-name/，spec持续演进形成审计链）、ECC（git-based archive，无spec治理）、mattpocock（简单git commit/merge，无归档机制）、gstack（/ship+/land-and-deploy+/canary发布流程，/document-release文档归档）。每条标注spec治理能力（OpenSpec最强→其他无）。右侧输出端是"闭环"圆环图标，标注"审计链可追溯"。底部标注核心差异：spec一次性vs持续演进，worktree清理的provenance检查。
整体风格：Figma UI 风格，蓝白科技风，扁平化矢量图标，细边框卡片，微阴影，浅灰背景，科技感网格纹理。配色：白色背景，蓝色主色调，红色错误路径，绿色成功路径，深蓝文字。从左到右事件流转，三层重试叠加。画面质量：超高分辨率，专业 PPT 级视觉。size: 1024x1024

## 公众号主图提示词

设计一张微信公众号封面主图。
主题：AI研发流程深度解析（十三）：Archive节点——从完成到闭环
内容：以一个完整的圆形闭环图标为核心，左侧是"完成"（代码变更），右侧是"闭环"（归档审计）。闭环由箭头连接形成圆环，环上标注"merge→archive→audit"。整体呈现"从完成到闭环"的归档过程。
根据以上文章内容的概念生成一张公众号的主图：size: 2368x1008   主图符合文章特点，作为文章的主图展示； 图片是要在手机上横向展示，要求： 现代科技企业风，浅色色背景，浅蓝色主色调，极强逻辑性， 高度概括化，概念化，有设计感， 适合产品展示、浅色背景，浅蓝色主色调，Figma UI 风格，蓝白科技风，只允许出现少量文字

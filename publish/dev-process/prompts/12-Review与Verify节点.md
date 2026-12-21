# AI研发流程深度解析（十二）：Review & Verify节点——从实现到确认

## 文章内文主图提示词

设计一张现代企业级中文流程图信息图。
主题：Review & Verify节点的五项目对比——从实现到确认。
整体布局：左侧输入端是"代码实现+commits"。中间核心分两层：上层Review机制对比（Superpowers：Per-task review gate + Whole-branch final review，Reviewers read-only，不信任implementer报告，三级findings：Critical/Important/Minor；OpenSpec：verify可选无强制review；ECC：multi-agent review + slop scan；mattpocock：12种Fowler smell baseline；gstack：/review+/codex+/cso多角色review），下层Verify机制对比（Superpowers：Iron Law NO COMPLETION CLAIMS WITHOUT FRESH VERIFICATION，Gate Function IDENTIFY→RUN→READ→VERIFY→CLAIM；OpenSpec：可选verify；ECC：997+内部测试；mattpocock：TDD绿即verify；gstack：/qa+/benchmark）。每条标注强制程度（Superpowers gate最强→OpenSpec可选最弱）。右侧输出端是"确认通过"徽章，标注"evidence-based claims"。底部标注关键设计：reviewer不能被告知忽略什么，receiving-code-review禁止表演性同意。
整体风格：Figma UI 风格，蓝白科技风，扁平化矢量图标，细边框卡片，微阴影，浅灰背景，科技感网格纹理。配色：白色背景，蓝色主色调，红色错误路径，绿色成功路径，深蓝文字。从左到右事件流转，三层重试叠加。画面质量：超高分辨率，专业 PPT 级视觉。size: 1024x1024

## 公众号主图提示词

设计一张微信公众号封面主图。
主题：AI研发流程深度解析（十二）：Review & Verify节点——从实现到确认
内容：以一个放大镜检查代码图标为核心，左侧是"Review"（代码审查），右侧是"Verify"（验证证据），中间用"&"连接。放大镜下方是一个checklist文档，checkbox全部打勾。整体呈现"从实现到确认"的质量保障过程。
根据以上文章内容的概念生成一张公众号的主图：size: 2368x1008   主图符合文章特点，作为文章的主图展示； 图片是要在手机上横向展示，要求： 现代科技企业风，浅色色背景，浅蓝色主色调，极强逻辑性， 高度概括化，概念化，有设计感， 适合产品展示、浅色背景，浅蓝色主色调，Figma UI 风格，蓝白科技风，只允许出现少量文字

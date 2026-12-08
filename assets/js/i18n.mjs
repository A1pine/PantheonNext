/**
 * English-source i18n. English strings are the keys; Chinese is the only
 * translation table. Missing entries fall back to English.
 */

import {
  formatAgeDays,
  formatDateKey,
  formatDateTimeUtc,
  formatRelative,
} from "./format.mjs";

const STORAGE_KEY = ["pantheon", "lang"].join(".");
const SUPPORTED = ["en", "zh"];

export const ZH = {
  // Shell
  "Overview": "总览",
  "Rankings": "排行",
  "Method": "方法",
  "Science": "科学",
  "General": "通用",
  "Auto research observatory": "自动科研观测台",
  "Skip to content": "跳到正文",
  "Primary": "主导航",
  "Category": "类别",
  "Switch to dark theme": "切换到深色主题",
  "Switch to light theme": "切换到浅色主题",
  "Switch to English": "切换到英文",
  "Switch to Chinese": "切换到中文",
  "PantheonNext on GitHub": "PantheonNext 的 GitHub",
  "PantheonNext home": "PantheonNext 首页",
  "PantheonNext tracks the heat and momentum of open-source auto-research projects.": "PantheonNext 追踪开源自动科研项目的热度与动量。",
  "Overview · {category}": "总览 · {category}",
  "This view is being assembled.": "此视图正在组装。",
  "The {view} view is not wired yet. The editorial shell and the data layer are in place.": "{view} 视图尚未接入；编辑外壳与数据层已就绪。",
  "Snapshot {date}": "快照 {date}",
  "Daily snapshots from GitHub. Heat is comparative, not a quality score.": "每日 GitHub 快照。热度是相对指标，不代表质量评分。",
  "Source": "源码",
  "Suggest a repository": "推荐仓库",
  "Data unavailable": "数据不可用",
  "Try again": "重试",
  "Local setup notes": "本地运行说明",
  "No snapshot is available": "暂无可用快照",
  "The snapshot could not be loaded": "快照加载失败",
  "Serve the project over HTTP and check that status/ contains a recent snapshot.": "请通过 HTTP 访问项目，并确认 status/ 中存在近期快照。",
  "Check that the site is served over HTTP and that the snapshot and score files are present.": "请确认站点通过 HTTP 访问，且快照与评分文件存在。",
  "Unknown": "未知",
  "Not scored": "未评分",
  "repository": "仓库",
  "All projects": "全部项目",
  "← All projects": "← 全部项目",
  "Back to rankings": "返回排行",
  "View on GitHub": "在 GitHub 查看",
  "View sampled values": "查看采样值",
  "Snapshot": "快照",
  "Value": "数值",
  "Sampled days": "采样日期",
  "Trend chart": "趋势图",
  "Peak {max} · Low {min}": "峰值 {max} · 低点 {min}",
  "#{rank} · {name} · {score} heat": "#{rank} · {name} · {score} 热度",
  "First snapshot": "首份快照",
  "History unavailable": "历史不可用",
  "Building history": "正在积累历史",
  "No matches": "无匹配",
  "Clear": "清除",

  // Overview
  "The research heat index.": "研究热度指数。",
  "Tracking {count} repositories in {category}. Heat blends recent activity, momentum and repository age; it is comparative, not a quality score.": "正在追踪 {count} 个{category}类仓库。热度综合近期活跃度、动量与仓库年龄；它是相对指标，不代表质量评分。",
  "Heat leader": "热度第一",
  "Largest star gain": "星标增长第一",
  "Not scored yet": "暂无评分",
  "Total heat · 0–100 · {count} repositories scored": "总热度 · 0–100 · {count} 个仓库有评分",
  "The latest snapshot has no score rows.": "最新快照没有评分记录。",
  "No positive gains": "无正增长",
  "Awaiting baseline": "等待基线",
  "Since {date}": "自 {date}",
  " · 1 day": " · 1 天",
  " · {count} days": " · {count} 天",
  " · {comparable} of {total} comparable": " · {comparable}/{total} 可比较",
  "This is the first snapshot. Deltas appear after the next daily run.": "这是首份快照。下一次每日运行后出现涨跌。",
  "The earlier snapshot could not be read; deltas are unavailable.": "无法读取上一份快照，涨跌不可用。",
  "{age} · {scored} of {total} scored": "{age} · {scored}/{total} 有评分",
  "Repositories": "仓库",
  "Scored": "有评分",
  "Total stars": "星标总数",
  "Languages": "语言",
  "This snapshot is getting old. ": "这份快照正在变旧。",
  "The newest file is {age}; the daily update may have stalled.": "最新文件为 {age}；每日更新可能已停滞。",
  "Scores and snapshot differ. ": "评分与快照日期不同。",
  "Heat has been calculated for {scoreDate}, but the newest snapshot file is {snapshotDate}. Scores are withheld until the matching snapshot is available.": "热度已计算到 {scoreDate}，但最新快照是 {snapshotDate}。在匹配快照可用前不展示评分。",
  "Heat was last calculated on {scoreDate}, while this snapshot is from {snapshotDate}. Unscored repositories are shown as such.": "热度最后计算于 {scoreDate}，本快照为 {snapshotDate}。未评分仓库会如此标注。",
  "Heat leaders": "热度榜",
  "Top {shown} of {scored} scored": "前 {shown} 名，共 {scored} 个有评分",
  "No scored repositories": "暂无有评分仓库",
  "Scores unavailable": "暂无评分",
  "No heat scores in this snapshot": "本快照没有热度评分",
  "The ranking will populate when score.py has calculated heat for the same snapshot date.": "当 score.py 为同一快照日期计算热度后，榜单会填充。",
  "All rankings →": "全部排行 →",
  "Movers": "涨跌",
  "Stars since {date}": "星标变化 · 自 {date}",
  "No earlier snapshot": "无更早快照",
  "No gains": "无增长",
  "Nothing rose since {date}": "自 {date} 以来没有上涨",
  "Star totals were flat or lower across the comparable repositories.": "可比较仓库的星标总量持平或下降。",
  "The earlier snapshot could not be read": "无法读取上一份快照",
  "The latest snapshot is shown. Deltas and sparklines return when the data service recovers.": "展示最新快照；数据服务恢复后涨跌与迷你趋势会回来。",
  "Momentum starts with the next snapshot": "动势从下一份快照开始",
  "The next daily run adds the first comparison.": "下一次每日运行会加入首个对比。",
  "{comparable} of {total} repositories have an earlier snapshot.": "{comparable}/{total} 个仓库有更早快照。",
  "Stars tracked": "星标趋势",
  "{count} snapshots sampled": "采样 {count} 份快照",
  "The trend starts with the next snapshot": "趋势从下一份快照开始",
  "Totals follow the repositories present in each sampled snapshot, so roster changes can move the line.": "总量按每个采样快照中的仓库计算，名单变化会影响曲线。",
  "No line is drawn from a single point. The chart returns when earlier snapshots are readable again.": "单点不画线；更早快照恢复可读后图表会回来。",
  "Totals follow the repositories present in each sampled snapshot.": "总量按每个采样快照中的仓库计算。",
  "Recently created": "最近创建",
  "Youngest in this snapshot": "本快照中最年轻",
  "No creation dates": "无创建日期",
  "Creation dates are unavailable": "创建日期不可用",
  "The snapshot does not include created_at values for these repositories.": "快照没有这些仓库的 created_at 值。",
  "Your pick today · ": "今日之选 · ",
  "{stars} stars · {language}": "{stars} 星标 · {language}",
  "Total stars · {category}": "星标总数 · {category}",
  "{date} · {age}": "{date} · {age}",
  "{age} · {scored} of {total} scored": "{age} · {scored}/{total} 有评分",
  "{name} stars across {count} snapshots": "{name} 在 {count} 份快照中的星标",
  "Star movers": "星标涨跌",
  "Stars tracked over time": "星标随时间变化",
  "Recently created repositories": "最近创建的仓库",
  "This run establishes the baseline. Deltas and sparklines appear after the next daily snapshot.": "本次运行建立基线。下一次每日快照后出现涨跌与迷你趋势。",

  // Rankings
  "Rankings · {category}": "排行 · {category}",
  "All {count} repositories": "共 {count} 个仓库",
  "Heat is the default order. {comparison} {scored} of {total} repositories are scored.": "默认按热度排序。{comparison} {scored}/{total} 个仓库有评分。",
  "The earlier snapshot could not be read, so star changes are unavailable.": "无法读取上一份快照，因此星标变化不可用。",
  "Star changes compare {previous} with {current}.": "星标变化比较 {previous} 与 {current}。",
  "No earlier snapshot is available yet.": "暂无更早快照。",
  " · deltas over {days} day(s)": " · 间隔 {days} 天",
  " · earlier snapshot unavailable": " · 上一份快照不可用",
  " · no earlier snapshot": " · 无更早快照",
  "Search owner or repository": "搜索 owner 或仓库",
  "Search repositories": "搜索仓库",
  "All languages": "全部语言",
  "Filter by language": "按语言筛选",
  "{language} ({count})": "{language}（{count}）",
  "{count} repositories · {scored} scored": "{count} 个仓库 · {scored} 个有评分",
  "{count} repository · {scored} scored": "{count} 个仓库 · {scored} 个有评分",
  " matching “{query}”": " 匹配“{query}”",
  " · page {page}/{pages}": " · 第 {page}/{pages} 页",
  "← Previous": "← 上一页",
  "Next →": "下一页 →",
  "{first}–{last} of {total}": "{first}–{last} / {total}",
  "0 repositories": "0 个仓库",
  "Compare": "对比",
  "Heat rank": "热度排名",
  "Project": "项目",
  "Language": "语言",
  "Heat": "热度",
  "Δ stars": "Δ 星标",
  "Stars": "星标",
  "Forks": "Fork 数",
  "Last commit": "最近提交",
  "Compare {name}": "对比 {name}",
  "Your pick": "今日之选",
  "Not present in the earlier snapshot": "不在上一份快照中",
  "The earlier snapshot could not be read": "无法读取上一份快照",
  "1 selected · choose one more": "已选 1 个 · 再选一个",
  "2 selected · ready to compare": "已选 2 个 · 可以对比",
  "Compare projects": "对比项目",
  "Close": "关闭",
  "No shared numeric metrics are available to compare.": "没有可比较的共享数值指标。",
  "The two projects are tied on the available headline metrics.": "两个项目在可用的主要指标上持平。",
  "{name} leads {leads}.": "{name} 领先 {leads}。",
  "{name} leads {leads}": "{name} 领先：{leads}",
  "{label} by {value}": "{label} {value}",
  "heat": "热度",
  "stars": "星标",
  "forks": "Fork 数",
  "mentionable users": "可提及用户",
  "star change": "星标变化",
  "The earlier snapshot could not be read, so star changes are unavailable. Period heat values are shown as stored by the scoring run.": "无法读取上一份快照，星标变化不可用。周期热度按评分运行存储的值展示。",
  "There is no earlier snapshot for star changes. Period heat values are shown as stored; equal 1-, 3- and 7-day values can reflect a missing baseline.": "没有更早快照可用于星标变化。周期热度按存储值展示；1/3/7 日值相同可能表示缺少基线。",
  "Star changes compare {previous} with {current}. Period heat values are shown as stored by the scoring run.": "星标变化比较 {previous} 与 {current}。周期热度按评分运行存储的值展示。",
  " Heat is from {date}, which differs from the snapshot date.": " 热度日期为 {date}，与快照日期不同。",
  "Earlier snapshot unavailable. ": "上一份快照不可用。",
  "Star changes are hidden; the latest snapshot is still shown.": "星标变化隐藏；仍展示最新快照。",
  "Heat is from {scoreDate} while this snapshot is from {snapshotDate}. Unavailable scores are shown as missing.": "热度来自 {scoreDate}，快照来自 {snapshotDate}。不可用评分显示为缺失。",
  "Snapshot is stale. ": "快照已过期。",
  "The newest file is {age}; the daily update may have stalled.": "最新文件为 {age}；每日更新可能已停滞。",
  "Try a shorter search term or choose a different language.": "尝试更短的搜索词或选择其他语言。",
  "No repositories match these filters.": "没有仓库匹配这些筛选条件。",
  "Heat: high to low": "热度：高到低",
  "Heat: low to high": "热度：低到高",
  "Stars: high to low": "星标：高到低",
  "Stars: low to high": "星标：低到高",
  "Star change: high to low": "星标变化：高到低",
  "Star change: low to high": "星标变化：低到高",
  "Forks: high to low": "Fork：高到低",
  "Forks: low to high": "Fork：低到高",
  "Last commit: newest": "最近提交：最新",
  "Last commit: oldest": "最近提交：最早",
  "Project: A to Z": "项目：A–Z",
  "Project: Z to A": "项目：Z–A",
  "Sort repositories": "排序仓库",
  "Repositories in the current snapshot": "当前快照中的仓库",
  "Heat #{rank}": "热度 #{rank}",
  "Star change": "星标变化",
  "Created": "创建",
  "{period} heat": "{period}热度",
  ", ": "、",
  ". ": "。",
  ".": "。",
  "Repository rankings": "仓库排行",
  "Compare repositories": "对比仓库",

  // Detail
  "{category} · repository": "{category} · 仓库",
  "Created {date}": "创建于 {date}",
  "Heat rank #{rank} of {total}": "热度排名 #{rank} / {total}",
  "Age factor ×{factor}": "年龄系数 ×{factor}",
  "Age factor —": "年龄系数 —",
  "Snapshot {date} · {age}": "快照 {date} · {age}",
  "Total heat / 100": "总热度 / 100",
  " · rank #{rank}": " · 第 {rank} 名",
  "1-day": "1 日",
  "3-day": "3 日",
  "7-day": "7 日",
  "No heat score exists for this snapshot, so period values and the fallback are unavailable.": "本快照没有热度评分，周期值与回退不可用。",
  "Period scores use recorded 1-, 3- and 7-day increments where a matching snapshot exists; otherwise they use 50% of the age-adjusted base score.": "周期分在有匹配快照时使用记录的 1/3/7 日增量；否则使用年龄修正后基础分的 50%。",
  "Observed metrics": "观测指标",
  "Changes since {date}": "自 {date} 的变化",
  "Open issues": "开放 issue",
  "Closed issues": "已关闭 issue",
  "Open pull requests": "开放 PR",
  "Closed pull requests": "已关闭 PR",
  "Mentionable users": "可提及用户",
  "Commits": "提交",
  "Watchers": "关注",
  " vs {date}": " · 对比 {date}",
  "Stars over time": "星标趋势",
  "{count} snapshots": "{count} 份快照",
  "Each daily file adds one point to this repository's star history.": "每个每日文件为该仓库的星标历史增加一个点。",
  "No line is drawn from one point. The chart returns when earlier snapshots are readable again.": "单点不画线；更早快照恢复可读后图表会回来。",
  "Score composition": "分数构成",
  "Before heat blending": "热度合成前",
  "Time activity": "时间活跃度",
  "Developer activity": "开发者活跃度",
  "Community activity": "社区活跃度",
  "Raw weighted total": "加权原始总分",
  "After age factor": "年龄系数修正后",
  "Age factor": "年龄系数",
  "weight 40%": "权重 40%",
  "weight 30%": "权重 30%",
  "Activity windows": "活跃窗口",
  "Window": "窗口",
  "Score": "分数",
  "Last open issue": "最近开放 issue",
  "Last closed issue": "最近关闭 issue",
  "Last open PR": "最近开放 PR",
  "Last closed PR": "最近关闭 PR",
  "Last fork": "最近 Fork",
  "Recorded increments": "记录的增量",
  "From the current score calculation": "来自当前评分计算",
  "No score-history row for this snapshot": "本快照没有评分历史记录",
  "The heat summary can exist without a matching history row. Increments and component details stay unavailable until score.py writes one for this date.": "热度摘要可能没有匹配的历史行；在 score.py 为该日期写入前，增量与构成明细不可用。",
  "No comparable windows": "无可比较窗口",
  "No increments were recorded": "未记录增量",
  "The history row exists, but no earlier snapshot matched the required 1-, 3- or 7-day offsets. Gaps in the snapshot history also produce this state.": "历史行存在，但没有更早快照匹配所需的 1/3/7 日偏移；快照历史缺口也会导致此状态。",
  "Recorded increments are hidden until the earlier snapshot is readable again.": "在上一份快照恢复可读前，记录的增量隐藏。",
  "Metric": "指标",
  "1 day": "1 日",
  "3 days": "3 日",
  "7 days": "7 日",
  "Activity": "活动",
  "Latest events in the snapshot": "快照中的最近事件",
  "Open pull request": "开放 PR",
  "Closed pull request": "已关闭 PR",
  "Open issue": "开放 issue",
  "Closed issue": "已关闭 issue",
  "Last fork": "最近 Fork",
  "How the heat index works →": "热度指数如何计算 →",
  "This repository is not present in the latest snapshot. It may have been removed from the watchlist or the snapshot may not include it yet.": "该仓库不在最新快照中。它可能已从观察列表移除，或快照尚未包含它。",
  "Today's pick": "今日之选",
  "One private pick per local day, stored only in this browser. It does not affect heat or rankings.": "每个本地自然日一次私有选择，仅存于此浏览器，不影响热度或排名。",
  "Make today's pick": "选择今日之选",
  "✓ Your pick today": "✓ 今日已选",
  "Saved for today.": "今日已保存。",
  "Already picked today": "今日已选过",
  "See today's pick →": "查看今日之选 →",
  "This browser blocks local storage, so the pick cannot be saved.": "浏览器阻止本地存储，无法保存选择。",
  "Snapshot is stale. ": "快照已过期。",
  "The newest file is {age}; the daily update may have stalled.": "最新文件为 {age}；每日更新可能已停滞。",
  "Changes since the previous snapshot are hidden; the current metrics and heat remain visible.": "上一份快照的变化隐藏；当前指标与热度仍可见。",
  "Period scores": "周期分",
  "Breakdown unavailable": "构成不可用",
  "The score components are missing for this snapshot": "本快照缺少评分构成",
  "The heat summary may exist without a score-history row for the same date.": "热度摘要可能存在，但没有同日的评分历史行。",
  "Window {index}": "窗口 {index}",
  "Stars · {name}": "星标 · {name}",

  // Method
  "How the heat index works.": "热度指数如何计算。",
  "PantheonNext watches a curated list of open-source research projects, captures a daily GitHub snapshot, and turns recent movement into a comparative heat score. It is a reading aid, not a verdict on research quality.": "PantheonNext 观察一组精选的开源研究项目，每日抓取 GitHub 快照，并把近期变化转化为可比较的热度分数。它是阅读辅助，不是对研究质量的裁判。",
  "What is measured": "衡量什么",
  "Each category has its own watchlist. The Science list focuses on automated research and scientific agents; the General list tracks adjacent tooling and agent infrastructure. Every daily run records stars, forks, watchers, issues, pull requests, mentionable users and commits for each repository.": "每个类别有自己的观察列表。科学类聚焦自动科研与科学智能体；通用类跟踪相邻工具与 agent 基础设施。每日运行记录每个仓库的星标、Fork、关注、issue、PR、可提及用户与提交。",
  "Rankings are normalized within a category. A score of 48.9 means 48.9 on that category's scale for that day; it cannot be compared directly with the other category or with a different day's ranking.": "排名在类别内归一化。48.9 表示该类别当天的 48.9 分；不能与其他类别或不同日期的排名直接比较。",
  "The base score": "基础分",
  "The base score combines three views of a project. Time activity rewards recent events; developer activity rewards issue and pull-request throughput; community activity rewards breadth of attention.": "基础分综合三个视角。时间活跃度奖励近期事件；开发者活跃度奖励 issue 与 PR 吞吐；社区活跃度奖励关注广度。",
  "Recency scores fall from 100 to 0 over roughly 30 days. Community activity is capped at 100, so very large repositories can saturate that component; the detail page shows the raw component values rather than hiding the cap.": "近期分数在约 30 天内从 100 降到 0。社区活跃度上限为 100，因此超大仓库可能使该构成饱和；详情页展示原始构成值，而不是隐藏上限。",
  "Age factor": "年龄系数",
  "Older repositories receive a multiplier so that a long-established project does not outrank a new project on accumulated size alone.": "较老的仓库会乘以系数，避免长期项目仅凭累计规模压过新项目。",
  "Repository age": "仓库年龄",
  "Factor": "系数",
  "Up to 1 year": "1 年以内",
  "1 to 2 years": "1–2 年",
  "2 years or more": "2 年及以上",
  "1.00 → 0.30 (linear)": "1.00 → 0.30（线性）",
  "Momentum and total heat": "动量与总热度",
  "Score.py compares the current snapshot with the exact 1-, 3- and 7-day snapshots. All numeric movement values in the category and window share one min–max normalization pool; the five values for a repository are then averaged. Negative movement is clamped to zero for scoring, so heat measures positive activity only.": "score.py 将当前快照与精确的 1/3/7 日前快照比较。类别与窗口内的所有数值变化共享一个 min–max 归一化池；仓库的五个值随后取平均。负增长在评分中截为 0，因此热度只衡量正向活动。",
  "When a window has no matching earlier snapshot, every value in that window falls back to 50% of the age-adjusted base score. This is why a fresh deployment can show equal 1-, 3- and 7-day scores. The detail page marks that fallback explicitly.": "当窗口没有匹配的更早快照时，该窗口的每个值回退到年龄修正后基础分的 50%。这就是新部署中 1/3/7 日分数相同的原因。详情页会明确标注回退。",
  "Two different deltas. ": "两种不同的变化。",
  "The heat calculation clamps negative movement to zero. The “Δ stars” column in Rankings is a raw snapshot-to-snapshot difference and can be negative.": "热度计算会把负增长截为 0；排行榜的“Δ stars”列是原始快照间差值，可以为负。",
  "Snapshots, gaps and freshness": "快照、缺口与新鲜度",
  "The GitHub Action runs daily around 16:00 UTC and keeps eight snapshot files (D-7 through D) so the seven-day window has a baseline. If a run fails, or a repository is missing from an older file, the recorded-increment table shows the gap. The heat window still uses the 50% fallback described above; PantheonNext never invents a recorded increment.": "GitHub Action 每日约 16:00 UTC 运行，保留 8 份快照（D-7 到 D），确保 7 日窗口有基线。如果运行失败，或仓库在旧文件中缺失，记录增量表会显示缺口。热度窗口仍使用上述 50% 回退；PantheonNext 不会虚构记录增量。",
  "The interface always names the snapshot date it is showing. A snapshot older than two days is marked as stale. Scores are only merged when their calculated_at date matches the snapshot date; otherwise the repository is shown as unscored and the mismatch is explained.": "界面始终显示正在展示的快照日期。超过 2 天的快照会标记为过期。评分只在 calculated_at 与快照日期一致时合并；否则仓库显示未评分，并解释日期不匹配。",
  "Your daily pick": "你的每日之选",
  "The daily pick is a personal bookmark stored in this browser's localStorage. It resets at local midnight, allows one repository per day, and never changes heat, rankings or any server-side data. Clearing site data clears the pick.": "每日之选是存储在本浏览器 localStorage 的私人书签。本地午夜重置，每天允许一个仓库，绝不改变热度、排名或任何服务端数据。清除站点数据会清除选择。",
  "Page state": "页面状态",
  "Category, search, sort, filters and page are encoded in the hash URL, so navigation and reloads restore them. The two-repository comparison tray is intentionally session-only: normal navigation keeps the selection, while a full page reload clears it.": "类别、搜索、排序、筛选与页码编码在 hash URL 中，导航和刷新会恢复。双仓对比托盘有意只保留在当前页面会话：正常导航保留选择，整页刷新会清空。",
  "Reading the numbers": "如何阅读这些数字",
  "Heat rewards movement, not importance. A small, fast-growing project can outrank a large, quiet one.": "热度奖励变化，不奖励重要性。小而快的项目可以超过大而安静的项目。",
  "Community activity saturates at 100; compare the component values on the detail page rather than reading total heat alone.": "社区活跃度上限为 100；请对比详情页的构成值，而不是只看总热度。",
  "The contributor field is GitHub's mentionable-user count, not a count of commit authors.": "贡献者字段是 GitHub 的 mentionable-user 计数，不是提交作者数。",
  "A high star count is not a high heat score by itself. Stars enter both the base score and the increment windows.": "高星标本身不等于高热度。星标同时进入基础分与增量窗口。",
  "Unscored repositories remain searchable and sortable; they are not silently removed from the list.": "未评分仓库仍可搜索和排序；不会从列表中静默移除。",
  "Source and corrections": "来源与纠错",
  "The scoring logic lives in score.py; the watchlists live in repos/science.json and repos/general.json. Both are open source.": "评分逻辑在 score.py；观察列表在 repos/science.json 与 repos/general.json。全部开源。",
  "View the source ↗": "查看源码 ↗",
  "Suggest a repository or correction ↗": "推荐仓库或纠错 ↗",
  "At a glance": "速览",
  "Base weights": "基础权重",
  "Heat windows": "热度窗口",
  "Snapshot set": "快照集合",
  "Daily update": "每日更新",
  "Daily pick": "每日之选",
  "1 / 3 / 7 days": "1 / 3 / 7 天",
  "~16:00 UTC": "约 16:00 UTC",
  "Local only": "仅本机",
  "watchlists": "观察列表",
  "source": "源码",
};

let currentLanguage = null;

function normalizeLanguage(value) {
  return SUPPORTED.includes(value) ? value : null;
}

function detectLanguage() {
  try {
    const stored = normalizeLanguage(globalThis.localStorage?.getItem(STORAGE_KEY));
    if (stored) return stored;
  } catch {
    // Ignore unavailable storage.
  }
  try {
    return String(globalThis.navigator?.language || "").toLowerCase().startsWith("zh")
      ? "zh"
      : "en";
  } catch {
    return "en";
  }
}

export function getLanguage() {
  if (!currentLanguage) currentLanguage = detectLanguage();
  return currentLanguage;
}

export function setLanguage(language) {
  const next = normalizeLanguage(language) || "en";
  currentLanguage = next;
  try {
    globalThis.localStorage?.setItem(STORAGE_KEY, next);
  } catch {
    // Ignore unavailable storage.
  }
  if (typeof document !== "undefined") {
    document.documentElement.lang = next === "zh" ? "zh-CN" : "en";
  }
  return next;
}

export function translateFor(language, text, params = {}) {
  const source =
    language === "zh" && Object.prototype.hasOwnProperty.call(ZH, text)
      ? ZH[text]
      : text;
  return String(source).replace(/\{(\w+)\}/g, (match, key) =>
    Object.prototype.hasOwnProperty.call(params, key) ? String(params[key]) : match
  );
}

export function t(text, params = {}) {
  return translateFor(getLanguage(), text, params);
}

export function isChinese() {
  return getLanguage() === "zh";
}

export function categoryLabel(category) {
  return t(category === "general" ? "General" : "Science");
}

export function localizedDate(key) {
  return formatDateKey(key, getLanguage());
}

export function localizedDateTime(value) {
  return formatDateTimeUtc(value, getLanguage());
}

export function localizedRelative(value, now = Date.now()) {
  return formatRelative(value, now, getLanguage());
}

export function localizedAge(days) {
  return formatAgeDays(days, getLanguage());
}

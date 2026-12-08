# 本地运行 PantheonNext

PantheonNext 现在是「静态看板 + 每日数据快照」的结构，没有前端构建步骤：

| 路径 | 作用 |
| --- | --- |
| `index.html` | 看板入口，只负责外壳与模块加载 |
| `assets/css/app.css` | 设计变量、布局与组件样式 |
| `assets/js/` | 原生 ES modules：数据、指标、路由、图表与视图 |
| `fetch_stats.py` | 调用 GitHub GraphQL 抓取仓库指标，写入 `status/` |
| `score.py` | 基于快照计算热度，写入 `scores/` |
| `snapshot_index.py` | 生成 `status/index.json`，让前端发现可用快照 |
| `data_retention.py` | 计算保留截止日，确保 D-7 快照仍在 |
| `status/`、`scores/`、`birth/` | 每日快照、热度结果、创建时间缓存 |
| `tests/` | Python 与 Node 单元测试 |

## 只看现有数据

```bash
./run_local.sh            # http://localhost:8000
./run_local.sh 9000       # 换端口
```

不需要 Token，也不需要安装 Python 依赖。脚本用 `python3 -m http.server` 起静态服务。

打开：

- `http://localhost:8000/#/overview/science`
- `http://localhost:8000/#/rankings/science`
- `http://localhost:8000/#/method`
- 仓库详情：从排行榜或总览点击仓库名

> 必须通过 HTTP 访问。直接双击 `index.html`（`file://`）会因 ES module 的 CORS 限制而无法加载。
> 当前目录下需要存在 `status/index.json` 或至少一份 `status/<category>_YYYYMMDD.json`；否则页面会显示可重试的「No snapshot is available」。

## 拉取最新数据（需要 GitHub Token）

`PANTHEON_TOKEN` 是一枚免费的 GitHub Personal Access Token，用于调用 GitHub GraphQL API：

1. 打开 <https://github.com/settings/tokens>。
2. Classic Token 勾选 `public_repo`（抓公开仓库足够）；Fine-grained 给 Public repositories 只读权限。
3. 复制形如 `ghp_xxxxxxxx` 的令牌。

```bash
export PANTHEON_TOKEN=ghp_xxxxxxxx
./run_local.sh --refresh     # 抓数据 + 重算分数 + 起服务
```

等价于：

```bash
.venv/bin/python fetch_stats.py   # 生成 status/<category>_<今天>.json 与 status/index.json
.venv/bin/python score.py         # 生成 scores/*.json
```

`fetch_stats.py` 保留最近 8 天的快照（D-7 到 D，确保 7 日窗口有基线），并在结束时原子写入 `status/index.json`。`score.py` 的增量依赖精确的 1/3/7 天前的快照；缺少对应日期时，热度窗口会回退到「年龄修正后基础分的 50%」，页面会明确标注。

当前 `status/` 从 2026-12-08 重新开始积累历史；趋势和 7 日窗口需要连续 8 次每日运行后才会完整。在此之前，界面显示「首次快照/基线」状态，不会伪造历史。`fetch_stats.py` 在扫描前会先用一次低成本的 rate-limit 查询校验 `PANTHEON_TOKEN`；Token 无效或过期会直接退出，不会写出不完整的快照。

## 测试

```bash
# 数据管道与 manifest
python3 -m unittest discover -s tests -t . -v

# 前端纯函数（Node 22+）
node --test tests/frontend/*.test.mjs
```

CI 会分别用 Python 3.9 和 Node 22 跑这两组测试。

## 数据与界面约定

- 前端优先读取 `status/index.json`；清单存在时不会逐日猜测旧快照。只有清单缺失时才按「heat 日期 + 最近日期」从新到旧做最多 4 次有界探测。
- 热度只在 `calculated_at` 与当前快照日期一致时合并；日期不一致时显示未评分和说明。
- 只有一份快照时，「Movers／趋势」显示首次快照状态，不伪造日增。
- 总览/排行榜的类别分区各自归一化，不能跨类别直接比较。
- 详情页的「Today's pick」只写入浏览器 `localStorage`（键名定义在 `assets/js/vote.mjs`），每个本地自然日一票，不进入热度、排行榜或服务器数据。
- 双仓对比选择只保存在当前页面会话内存；正常路由跳转会保留，整页刷新会清空。这是有意的产品行为。

## 常见问题

| 现象 | 处理 |
| --- | --- |
| 页面一直显示加载骨架 | 检查 `status/index.json` 与对应快照是否存在，服务是否通过 HTTP |
| 404：`status/index.json` | 先运行一次 `fetch_stats.py`，或手动运行 `python3 -c "from pathlib import Path; from snapshot_index import write_snapshot_index; write_snapshot_index(Path('status'))"` |
| 所有仓库显示 Not scored | `scores/<category>_heat.json` 缺失，或 `calculated_at` 与快照日期不一致 |
| 趋势只有一份点 | 正常：需要连续多天的 `status/` 快照 |
| `--refresh` 报 Token 错误 | 检查 `PANTHEON_TOKEN` 是否导出、是否过期 |

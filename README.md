<div align="center">

# PantheonNext for Auto Research

<p align="center">
  <a href="#project-overview">Overview</a> · <a href="#core-advantages">Advantages</a> · <a href="#quick-start">Quick Start</a> · <a href="#project-structure">Project Structure</a> · <a href="#license">License</a> · <a href="#contributing">Contributing</a> · <a href="#contact--support">Contact & Support</a>
</p>

</div>
<div align="center">
  <img src="./assets/pantheon.png" alt="PantheonNext Banner" width="100%">
  <p><strong>An MIT-licensed extension of Pantheon for automated research.</strong></p>
  <p>✨ Wisdom Unlocks the Path · Automated Research ✨</p>
  <p>
    <a href="#license"><img src="https://img.shields.io/badge/License-MIT-blue.svg" alt="License: MIT"></a>
    <a href="#project-structure"><img src="https://img.shields.io/badge/Language-Multi--lang-brightgreen.svg" alt="Language: Multi-lang"></a>
    <a href="#contributing"><img src="https://img.shields.io/badge/Contributions-Welcome-orange.svg" alt="Contributions Welcome"></a>
  </p>
</div>

## Project Overview

PantheonNext is an **MIT-licensed extension of [Pantheon](https://github.com/cadslab/Pantheon)**, the open-source automated research observatory originally created by CADS Lab. It keeps the upstream MIT license and attribution while extending the project with a rebuilt static frontend, bilingual English/Chinese interface, manifest-first data discovery, a local daily pick, and additional deployment options.

The extension is designed for researchers and knowledge explorers, with a core mission to **break down information barriers, simplify research workflows, and enhance the efficiency of knowledge mining**.

In traditional research models, researchers often spend enormous amounts of time sifting through massive volumes of literature/data, conducting repetitive validations, and engaging in inefficient trial-and-error processes. PantheonNext aims to build an intelligent capability that is "non-physical yet logically refined" — leveraging automation and intelligent technologies to free researchers from tedious information processing, allowing them to focus on the exploration and breakthrough of core issues.

### Relationship to Pantheon

PantheonNext is maintained independently as an extension of Pantheon, not as a replacement for the upstream project. The original Pantheon codebase, scoring concept, and MIT license remain the foundation; PantheonNext adds the frontend and data-contract work described in this repository. Upstream: [cadslab/Pantheon](https://github.com/cadslab/Pantheon).

## Core Advantages

| Feature                  | Details                                                                                                      |
| ------------------------ | ------------------------------------------------------------------------------------------------------------ |
| Daily heat ranking       | A transparent, category-normalized heat score built from activity, momentum, community signals and repo age |
| Fast comparison          | Search, language filters, sortable rankings, a two-repository compare dialog and per-repository detail pages |
| Honest data states       | Snapshot dates, score-date mismatches, missing baselines and stale data are named instead of hidden          |
| Local-first daily pick   | One private “today's pick” per browser per day; stored in localStorage and never mixed into rankings         |
| Bilingual interface      | English and Simplified Chinese, with localized dates, relative times, empty states and document titles       |
| Static, dependency-free  | No frontend build, no chart library, no CDN; deployable directly on GitHub Pages                             |
| Open methodology         | The score lives in `score.py`; every input snapshot and calculated score is committed to the repository      |

## Quick Start

### Visit the dashboard

Open [https://blog.xuningtan.com/PantheonNext/](https://blog.xuningtan.com/PantheonNext/) in a modern browser. No account or upload is required. The interface follows the browser language (Chinese browsers open in 中文) and includes an EN/中 switch in the header; the choice is stored in this browser.

- `#/overview/science` — current leaders, movers, star history and recently created projects
- `#/rankings/science` — search, filter, sort and compare repositories
- `#/method` — formula, weights, fallback rules and data caveats
- Click a repository name to open its detail page and its local daily pick

### Run locally

```bash
./run_local.sh            # http://localhost:8000
./run_local.sh --refresh  # fetch fresh GitHub data first (needs PANTHEON_TOKEN)
```

See [RUN_LOCAL.md](./RUN_LOCAL.md) for token setup, data refresh and test commands. `fetch_stats.py` validates `PANTHEON_TOKEN` with a cheap rate-limit query before scanning; an invalid or expired token exits non-zero without writing a partial snapshot.

### Deployment

GitHub Pages serves `main` at [https://blog.xuningtan.com/PantheonNext/](https://blog.xuningtan.com/PantheonNext/); every push to `main` rebuilds the site, including the daily data commits.

Cloudflare Pages is a good optional alternative for preview deployments and edge delivery. Connect the repository in the Cloudflare dashboard, choose **None** as the framework preset, use this build command, and set the output directory to `dist`:

```bash
mkdir -p dist && cp -R index.html assets status scores birth dist/
```

No `wrangler.toml` is required. The current `blog.xuningtan.com/PantheonNext/` path is served by GitHub Pages, so use a `*.pages.dev` address or a separate custom subdomain for Cloudflare rather than reusing that path.

### Snapshot history

The current retention window starts with the 2026-12-08 snapshot. PantheonNext keeps eight files (D-7 through D), so the 1-, 3- and 7-day heat windows and the trend line fill in after eight consecutive daily runs. Until then the interface labels the state as a first snapshot/baseline instead of inventing history.

## Project Structure

```
PantheonNext/
├── index.html                  # Dashboard shell (ES module entry)
├── assets/
│   ├── css/app.css             # Design tokens, layout and components
│   ├── js/
│   │   ├── app.mjs             # Boot, routing, theme, vote rollover
│   │   ├── data.mjs            # Manifest-first snapshot loading
│   │   ├── metrics.mjs         # Merge, deltas, ranking and sorting
│   │   ├── format.mjs          # Dates, numbers and deltas
│   │   ├── charts.mjs          # CSS bars and SVG trends
│   │   ├── router.mjs          # Hash routes and query state
│   │   ├── vote.mjs            # Local daily pick
│   │   └── views/              # Overview, rankings, detail, method
│   └── pantheon.png            # Repository banner
├── fetch_stats.py              # GitHub GraphQL snapshots -> status/
├── score.py                    # Heat calculation -> scores/
├── snapshot_index.py           # status/index.json manifest writer
├── data_retention.py           # D-7-aware snapshot retention helper
├── repos/                      # Watchlists (science.json, general.json)
├── status/                     # Daily snapshots (D-7 through D, 8 files)
├── scores/                     # Heat summaries and score history
├── birth/                      # First-seen creation timestamps
├── tests/                      # Python unittest + Node tests
└── .github/workflows/          # Daily data update + test workflow
```
## 🔥 Citation

If you use PantheonNext in your research, please cite both the evaluation paper and the PantheonNext project:

### 1. Evaluation paper

```bibtex
@article{Yu_Li_2026,title={Evaluating Automatic Research Platforms via Open-Source Community Popularity Metrics: An Ecological Assessment Framework},
volume={3},url={https://ojs.apspublisher.com/index.php/jaet/article/view/1559}, DOI={10.62177/jaet.v3i3.1559}, abstractNote={&amp;lt;p&amp;gt;Automatic research platforms that leverage large language models (LLMs) and multi-agent frameworks to autonomously conduct scientific discovery have proliferated rapidly in open-source communities. Evaluating these platforms remains a challenge: traditional methods assess output quality with accuracy, logic, and completeness, yet these dimensions are subjective, difficult to standardize across heterogeneous platforms, and blind to long-term ecological vitality. This thesis proposes an ecological evaluation framework that relies exclusively on open-source community popularity metrics as the sole basis for platform assessment. We construct a multi-dimensional indicator system encompassing four dimensions of platform popularity, community activity, maintenance sustainability, and ecological expansion, and develop a unified quantitative scoring model grounded in GitHub metrics with stars, forks, issues, pull requests, contributors, and commit frequency and time-decayed heat scores. Empirical analysis covers 54 general-purpose and 112 science-oriented automatic research platforms, yielding comprehensive community-level rankings. Our results demonstrate that community popularity metrics effectively differentiate platforms by sustained engagement and long-term development potential, revealing an evaluation perspective that complements and, in some respects, surpasses traditional quality-centric assessments. The proposed framework provides actionable insights for platform selection by users, operational optimization by developers, and ecosystem analysis for researchers.&amp;lt;/p&amp;gt;}, number={3}, journal={Journal of Advances in Engineering and Technology}, author={Yu, Chenfeng and Li, Jingming}, year={2026}, month={Aug.} }
```

### 2. PantheonNext project

```bibtex
@misc{PantheonNext2026,
  title        = {PantheonNext: An MIT-Licensed Extension of Pantheon for Automated Research},
  author       = {{A1pine}},
  year         = {2026},
  howpublished = {\url{https://github.com/A1pine/PantheonNext}},
  note         = {MIT License. Extension of the Pantheon project (cadslab/Pantheon).}
}
```

Project links: [PantheonNext](https://github.com/A1pine/PantheonNext) · upstream [Pantheon](https://github.com/cadslab/Pantheon).

## License

PantheonNext is an **MIT-licensed extension of Pantheon**. It is distributed under the MIT License inherited from the upstream project — see the [LICENSE](LICENSE) file for details. The original copyright and license notices are retained. Under the MIT License, you are free to use, modify, distribute, and commercially exploit the code, as long as the original license statement is retained.

## Contributing

We warmly welcome contributions from the community! Whether it's bug fixes, feature enhancements, documentation improvements, or proposal of new ideas, all forms of contribution are valued.

Please ensure your code adheres to the project's coding standards and includes appropriate test cases (if applicable). For major changes, it is recommended to open an issue first to discuss the proposed modification with the maintainers.

Before opening a pull request, run the same checks as CI:

```bash
python3 -m unittest discover -s tests -t . -v
node --test tests/frontend/*.test.mjs
```

## Contact & Support

- **PantheonNext maintainer**: A1pine (independent extension)
- **Upstream project**: CADS Lab — [cadslab/Pantheon](https://github.com/cadslab/Pantheon)
- **Issue Tracking**: Report PantheonNext bugs or propose feature requests via [GitHub Issues](https://github.com/A1pine/PantheonNext/issues)

## Acknowledgements

We would like to thank CADS Lab and the original Pantheon contributors, whose MIT-licensed work forms the foundation of this extension. We also thank all contributors and open-source projects that have inspired PantheonNext's development. This project is built on the spirit of open collaboration, and we are grateful for the support of the global research and developer community.

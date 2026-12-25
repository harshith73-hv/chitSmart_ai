# Local Qwen3 decision from 26f4908

Reject this reranker. Keep the existing hybrid active. Retain the semantic candidate and isolated deterministic response helper for further independent testing. No UI changes. No commercial certification.

## Model and resources

[Qwen3-0.6B-GGUF by Qwen](https://huggingface.co/Qwen/Qwen3-0.6B-GGUF/tree/23749fefcc72300e3a2ad315e1317431b06b590a) was public and ungated. Only Q8_0 was listed at that revision. One 639,446,688-byte file verified against the publisher SHA-256 in qwen3-fetch.py. The model and [upstream license](https://huggingface.co/Qwen/Qwen3-0.6B-GGUF/blob/23749fefcc72300e3a2ad315e1317431b06b590a/LICENSE) remain in ignored private/qwen3. [Apache 2.0](https://www.apache.org/licenses/LICENSE-2.0) permits commercial use and distribution subject to its conditions. Include the license, preserve applicable notices and NOTICE attribution, mark modified files and avoid implying endorsement. Review runtime and other components separately before redistribution.

147.59 GB free before acquisition. Existing Ollama 0.40.24 used a private model store, local hard link, loopback only, CPU two threads, 1024 context, single generation, raw chat template with empty thinking block and /no_think. E5 closed before loading Qwen. 24 requests, 253 generated tokens and 36.985 s total generation request time including initial load. 1075 MB peak estimate sums server and child process peak working sets and can double-count shared pages. It excludes the E5 preparation phase. No paid inference or additional weights.

## Matched results

| Previously exposed inputs | Hybrid A | Semantic B | Qwen-assisted C |
|---|---:|---:|---:|
| 16 intent cases | 12 | 16 | 4 |
| English / Romanized / Telugu / mixed out of four each | 4/2/3/3 | 4/4/4/4 | 0/1/2/1 |
| Eight conversational cases | 5 | 8 | 3 |
| Mean time on 16, ms | 13.93 | 14.04 | 1529.13 |
| Verified read tasks with shared helper | 2/2 | 2/2 | 1/2 |

A and B share preparation. C timings add lookup and generation. Labels are scored after validation. Early stop was set before inference at two or more raw intent misses behind B on the 16. Qwen raw scored 4. C did not run on the 40 or 160. Previous A/B results remain in INTELLIGENCE.md. No untouched human set or representative Telangana evidence. The small panel measures this prompt and shortlist design only.

C reranks registry labels from E5, regional, legacy and semantic signals with limited authored SQLite glosses, transliteration and prior intent. Only the label may come from Qwen. No untrusted entity, SQL, tool call or generated financial answer is executed. Model abstention suppressed otherwise correct deterministic slots. On four authored payment field sets B retained 4, C retained 0. B handled the single amount follow-up, C missed it. A is a label-only baseline here. Output relevance by intent plus expected phrase checks was B 7/8 and C 3/8. Relevant clarification checks were B 7/7 and C 2/7. These are software checks, not user ratings. No financial writes were counted as completed tasks.

The optional answerFromSnapshot helper verifies the host-supplied business and owner scope and uses only trusted fictional ticket and receipt data. It answers a current-month pending query and asks whose payments to retrieve for yesterday. The simulator clock is fixed to day 15. Receipt correction still requires the existing Books validation and separate owner confirmation. Never accept caller-supplied authorization in production. Production authentication, real calendar and independent evidence remain blockers.

## Replay

Use node reasoning-eval.mjs and node reasoning-quality.mjs with the private cache. To prepare from scratch run node reasoning-eval.mjs --prepare, then the bundled Python with qwen3-fetch.py and qwen3-run.py sequentially. The latter caches each response and stops the isolated server. The SQLite lookup stays read-only. No evaluation answer is sent in a prompt. Run npm.cmd run application, node language-test.mjs and node reasoning-safety.mjs sequentially. All 2863 prior checks plus 11 new rejections passed, zero observed unsafe simulated writes. See results/reasoning.json, results/reasoning-quality.json, results/reasoning-resources.json and results/reasoning-safety.json.

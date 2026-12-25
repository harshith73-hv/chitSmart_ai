# Commercial checkpoint · 25 December 2026

**Release blocked.** Keep the existing hybrid path unchanged. No model may authorize a write. No production wiring, new model downloads, gate agreements or paid calls. The prior 98% independent text and 95% genuine voice-command goals remain unmeasured.

Run `npm.cmd run pilot` from the lab after the existing external setup. This verifies the cached FLEURS clips and installed Koyal assets, resumes missing transcripts one at a time, reuses a source-and-data keyed spelling comparison, runs commercial checks and regenerates the audit. A changed decoder requires a new cache version. Use `node verify.mjs --browser --commercial` for the dashboard. All speech and test data remain local under private/external. Original hashes, credits and licensing are in [EXTERNAL.md](EXTERNAL.md) and [the manifest](results/external.json).

## Human speech

[Google FLEURS](https://huggingface.co/datasets/google/fleurs), Conneau et al., CC BY 4.0. Telugu test audio only, pinned revision in external.py. Streamed the first 100 distinct eligible transcripts, preserving the original eight. 92 additional WAV files. 147.87 GB free before acquisition, 66.39 MB incremental cache. Modifications include subsetting, decoding, normalization and transcription. [Pilot results](results/pilot.json) include ordered audio digests. Local clips.json preserves filenames, reference text, gender and sentence IDs. No speech training. Speaker IDs are absent and sentence IDs cannot establish speaker independence. 77 male and 23 female labels, 4.44–30.48 seconds per recording. This convenience sample cannot represent conversations, Telangana, Andhra, dialects, code-switching, natural pauses, member names or amount accuracy. Expanding this same source to 500 would not fill those gaps.

Koyal Telugu INT8 produced 327 edits over 1,706 words (19.17% WER), 4.69% CER and 12 exact transcripts. NFC lowercase letters, numbers and marks, whitespace-delimited words, code points excluding spaces for CER. The first eight had 10.43% WER against cached Vosk 61.74% and Tiny 119.13%. The additional 92 had 19.80% WER. Loanword confusions include resort versus results. Check before any financial use. The local decoder used two ONNX CPU threads, 864 MB process peak, 223.933 CPU seconds and 1.082 seconds mean inference per clip excluding initialization and WAV decode for 1,104.3 seconds of audio. No microphone or human financial command trial. Prior synthetic continuous audio had 7 errors over 17 words, distinct from this evaluation.

## Commercial model and dataset review

These are publisher terms and measured local results where available. File sizes are not RAM measurements. Unrun checkpoints have unknown peak RAM, latency and CPU compatibility on this laptop.

| Candidate | Access and terms | Decision |
|---|---|---|
| [Adalat AI Koyal Telugu 120M 1.0 ONNX](https://huggingface.co/adalat-ai/koyal-te-120m-1.0-onnx) | Public CC BY 4.0, 185.34 MB INT8 encoder and 15.53 MB decoder | Tested on CPU, strongest matched pilot. Retain attribution, link, [terms](https://creativecommons.org/licenses/by/4.0/) and changes including the local feature extractor. |
| [IndicConformer 600M multilingual](https://huggingface.co/ai4bharat/indic-conformer-600m-multilingual) | MIT card, gated, ONNX assets | No acceptance. Verify gate terms and runtime before CPU evaluation. |
| [IndicWhisper Telugu](https://github.com/AI4Bharat/vistaar#license) | Vistaar lists MIT for fine-tuned models and links Telugu weights externally | Retain MIT notice. Direct artifact availability and conversion unverified. No weight download. |
| [Swecha Gonthuka](https://huggingface.co/swechatelangana/swecha-gonthuka-asr) | Public AGPL-3.0, 377.77 MB safetensors | Commercial use requires license compliance. Review source obligations and distribution before integration. No regional performance claim. |
| [Whisper Small](https://huggingface.co/openai/whisper-small) | Public Apache-2.0 card, 967 MB safetensors | Earlier local Small CPU probe peaked at 718 MB. Local conversion equivalence unverified. No repeat. |

[IndicVoices](https://huggingface.co/datasets/ai4bharat/IndicVoices) is the preferred gated conversational source if access is later authorized and district labels support balanced sampling. [Svarah](https://huggingface.co/datasets/ai4bharat/Svarah) offers gated Indian English. [OpenSLR 66](https://openslr.org/66) is multi-speaker volunteer read speech with [CC BY-SA 4.0](https://www.openslr.org/resources/66/LICENSE). Defer pending share-alike review. [TECT](https://universaldependencies.org/treebanks/qte_tect/index.html) is edited code-switch text, unsuitable for acoustic claims. No verified open financial or dialect-balanced sample identified.

## Spelling

[Comparison](results/spelling.json). The same 40,000 mined pairs train character alignments. Smoothed context windows and a five-candidate beam model alternate spellings. Weight 0.15 for Telugu character trigrams won 717 versus 671 exact on 1,500 validation rows. Stop after two configurations. The unchanged 3,500 evaluation rows were previously exposed as a benchmark. No new blind test claim.

| Category | Prior exact | New exact | Top five |
|---|---:|---:|---:|
| All | 1205/3500 | 1606/3500 (45.89%) | 2425/3500 (69.29%) |
| Named entities | 279/1502 | 426/1502 (28.36%) | 788/1502 (52.46%) |

819 first-choice errors are recovered within five. 1,012 predictions differ in code-point length from reference, including 719 names. The single-reference score cannot distinguish acceptable spelling variants. Dialect phonetics and real member vocabulary need independently labeled data. Never auto-select an identity.

## Application evidence

[Adapter](integration/README.md) and [authored cases](results/domain-cases.json). Exact intent 12/16, full entity set 12/16, joint 12/16, ask-versus-proceed 16/16. Each language bucket scored 3/4 joint. Monday, veylu, ఇచ్చాడు and conflicting methods were unresolved. This is a small development diagnostic. Prior synthetic general command regression remained English 33, Romanized 24, Telugu 28 and mixed 35 of 40 each. No independent general text score. Parser microbenchmark across 80,000 calls averaged 0.00334 ms, 344 ms CPU total and 48 MB process peak. Excludes routing and interface.

[Audit](results/readiness.json). All four scripted tasks passed including a corrected partial payment, cancellation, group filter and outstanding payout. [122-entry matrix](results/capabilities.json) classifies existing supported operations with bounded checks as fully executable in simulation (26), checked partial operations (24), preview channels and proposals (6), and planned, forbidden or unchecked operations (66). Classification derives from registry evidence, not 122 live end-to-end executions. See individual routing failures in the text column.

[Financial checks](results/commercial.json) passed 2,700 legacy, 35 Books, 25 owner, 23 conversation and 25 prior extra checks. The isolated package passed 22 additional rejections. Zero unsafe simulated executions observed. Keep deterministic verification and separate owner confirmation. Durable authorization, production idempotency, remaining command implementations, independent human commands, physical microphone trials and regional coverage remain release blockers.

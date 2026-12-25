# Advanced experiments

## Why the earlier run scored 55%

Replaying f4a67b0 reproduces 1,694/3,080. Each final clause appears once alone and 76 times after other clauses. Removing the known correction prefix reduces the evaluation to 22/40. There are 18 distinct errors, including four where the deterministic route overruled a correct linear suggestion. Their requests concern membership versus chit navigation, reminders versus debtors, recording a receipt versus history, and settings versus reminders. The other 14 were classifier errors after clarification. Routing a clarification to a forced class hides uncertainty, so no such label can authorize a write.

The 20 labels were balanced. The 24,400 training strings supplied only 80 distinct targets. Repeating pairs magnified the same vocabulary gaps. The test misses included ten Romanized Telugu requests and eight English ones. None of the two script-only or mixed categories has enough representation in the old final targets to infer proficiency. Regional spelling like “iyani” and indirect requests like “today at a glance” lack close lexical evidence. “lekka patralu” and “file loki teesuko” are underspecified outside this domain. “who is enrolled” could mean the member directory or group enrollment. The expected labels are defensible within the synthetic task but ambiguous in isolation. No human adjudication was available. No labels were silently relabeled.

The cash receipt routing miss lost all three fields. Payment slots therefore scored 77/154 each, representing one correct final payment out of two. Both cancellation clauses were missed. Following a fixed separator is insufficient evidence for conversational memory. Creation, enrollment and payout writes were absent from those 20 classes and their absence cannot explain classification errors on that set. Test them separately in Books.

## Method

Use 160 distinct training clauses, 80 validation clauses, the 40 previously exposed final clauses for regression, and 120 new synthetic targets held aside until selection. All are authored synthetic material. The fixed selection criterion is validation correct count with earlier candidates winning ties. A normalized source uniqueness check and a cross-split character trigram Dice threshold of 0.85 catch close copies. Related meanings, shared vocabulary and generator style remain. Each new intent gets three English, one Romanized, one Telugu and one mixed request. Reuse of this panel is regression only. Dialogue and payment probes are exposed development checks, including some shared text, excluded from selection.

The semantic classifier compares normalized query vectors to labeled examples and normalized class centers. The validation grid mixes nearest example and class center with weights 0, 0.5 and 1, with and without deterministic precedence. The legacy checkpoint has its original training set. Fresh linear models use the same new clauses as the semantic candidates. Model changes and dataset changes both affect the legacy comparison. Encoder fit time includes loading and prototype construction. Validation latency includes encoding and parser overhead. Memory is process high-water RSS, not per-model allocation.

## Local model review

The bundled Transformers.js runtime runs q8 ONNX encoders on CPU with two intra-op threads and one inter-op thread. Remote model access is disabled. Upstream licenses below refer to model cards. Keep local conversion provenance and licenses under review before distribution.

- [E5 small](https://huggingface.co/intfloat/multilingual-e5-small) and [E5 base](https://huggingface.co/intfloat/multilingual-e5-base) list MIT. Local ONNX files are 118 and 279 MB.
- [Multilingual MiniLM](https://huggingface.co/sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2) lists Apache 2.0. The local model is 118 MB.
- [IndicBERTv2](https://huggingface.co/onnx-community/IndicBERTv2-MLM-only-ONNX) lists MIT. This 280 MB masked language model outputs vocabulary logits. The archived 25/100 probe consumed about 1.6 GB and 381 ms median per query. Treating these logits as sentence vectors is inappropriate. No new logits retrieval run.
- [MuRIL](https://huggingface.co/google/muril-base-cased) lists Apache 2.0. [IndicXlit](https://github.com/AI4Bharat/IndicXlit#license) lists MIT for code and models. Neither has a verified local runtime and weights here. No download, integration or memory estimate. No cached instruction checkpoint suitable for this experiment was identified. Neural tuning would require training weights, licensed data and a separate feasibility measurement.

## Simulator boundaries

Books is a session-local command grammar with unique member, group and receipt identifiers. Every mutation is staged on a clone and requires a single-use review within 60 seconds. Multiple commands are atomic. Explicit switch and cancellation invalidate prior reviews. Only unambiguous recent registration and group references are supported. The separate advisory dialogue keeps only previous intent, handles a small set of follow-ups, corrections and sequential requests and cannot call Books.

Books starts in January 2027, works in whole rupees and supports one lifting per group per month. Use “next month then installment A1 800” after all dues and prizes are settled. No arrears rollover, historical corrections, authentication, real authorization, fees, dividends or full accounting parity. Same-amount payments per ticket per month are conservatively blocked. Export is fictional JSON. No notifications are sent.

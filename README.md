See [RESTORE.md](RESTORE.md) first for public checkout instructions.

# ChitSmart AI Lab 0.1.0

## Conversational checkpoint

Run `node server.mjs 8788` and visit http://127.0.0.1:8788. Use Books for fictional operations or Automated Training → Evaluate conversation and voice for the bounded experiment. In a completed conversation version select Experimental Romanized detection to test the candidate. The default remains E5. Run `node auto.mjs --conversation` for unattended evaluation. See [current evidence](HANDOFF.md) and [optional recording protocol](RECORDING.md).

## One-owner checkpoint

Run `node auto.mjs --owner` or choose **Run owner and Telugu checks** in Automated Training. See [HANDOFF.md](HANDOFF.md) for the current rules and results. [commands.json](commands.json) separates Books, advisory, planned, blocked and archived operations. The Books demo initializes Asha's registered Lotus identity once per ephemeral session. No cross-business switch or identity edit is permitted. The earlier experiments below remain available for regression.

## Advanced checkpoint

Run `node auto.mjs --advanced` or select **Compare semantic models** in Automated Training. Choose the resulting version and try **Suggest intents**. Run `node advanced-replay.mjs` to verify the committed classifier with the existing local E5 Small assets. Books is a separate simulation with its own examples and confirmation controls. See [HANDOFF.md](HANDOFF.md) and [RESEARCH.md](RESEARCH.md) for the comparison, scope and limitations.

## Original automated training checkpoint

Run `node auto.mjs` from the lab root for the text pipeline. It regenerates synthetic data, validates operation coverage and unique normalized source phrases, runs simulator regression and router comparisons, trains candidates sequentially, selects by validation hits and scores the selected version on the synthetic test split. No model is installed into Chat. Run `node server.mjs 8788` and open http://127.0.0.1:8788 for Automated Training if the default port is occupied. Browser storage is separate per port.

Use `node auto.mjs pause`, `node auto.mjs --resume` or `node auto.mjs stop` or use the dashboard. Resume after interruption with unchanged code and data. Work restarts from the last saved batch or model. Stop ends a run. Start creates a new version. Keep one worker per lab. Runs live under ignored private/auto with separate numeric version directories. Export prior versions from the dashboard to recover an earlier model, development dataset or report. The test split is reconstructed by corpus.mjs and excluded from dashboard exports. Only the first evaluation of a frozen split can count as fresh evidence.

Run `node verify.mjs --browser` for Chrome checks or add `--automate` to start, pause, resume and export a full run. Run `node speech-check.mjs` separately when training is idle. It uses bundled eSpeak NG and synthetic fixtures, skipping decoders with saved results. Keep results/synthetic-v2.json archived before a fresh comparison. Each speech sample starts a cold process. The Telugu Vosk and Koyal models and English Base.en are deliberately stressed outside their language on this mixed panel.

See HANDOFF.md for scope, evidence and integration limits.

Local research workspace based on 61d30f8. No release approval. Cost ₹0.

## Start in PowerShell

    # Open PowerShell in the checkout
    node server.mjs

Open http://127.0.0.1:8787 in Chrome. Stop with Ctrl+C. Node 26 and the copied Windows dependencies are used directly. No install or database setup. The site only serves the dashboard and local API. Use a private trusted machine. Each refresh creates a new in-memory simulation. Browser IndexedDB at this origin keeps reviewed rows, recordings, classifier checkpoints and run history. Clearing site data erases them. Export JSON includes raw base64 mono float32 at 16 kHz. Store it privately. Do not upload or commit recordings. The Git repository alone cannot restore ignored dependencies or models.

## Map and evidence

copies.json maps every original path under from to the same path under to unless destination is specified. It includes byte counts and SHA-256. before.json is private Git integrity evidence. results/integrity.json summarizes verification.

- src/features/ai-assistant contains the original widget, deterministicRouter, planner and tool registry, language and scope, group and enrollment state, voiceEngine, printedNames OCR and Owner reviews. Other src/features, lib and types hold dependencies. src/test holds original AI tests.
- supabase/functions/ai-hybrid-assistant holds the archived Edge Function. The original widget, network APIs, document export, OCR, enrollment and browser speech implementations are reference source only. No live execution, authentication or database. The lab runs the original parser and planner with an isolated tool adapter. Unsupported tools show proposals only. Do not run archived scripts or app commands.
- archive contains original package manifests. node_modules and .phase81-tools contain local runtimes, OCR resources, models, py312, synthetic matched and koyal600 PCM and speech transcripts. Human recordings and external parquet excluded. matched/samples.json contains synthetic entries only. scripts holds original benchmarks, frozen examples, voice pilot and local wrappers. Original scripts may assume other repo tooling.
- test-results/phase81 contains copied historical evidence including failures. baseline.json separates Owner-supplied historical results. results contains fresh text, safety and decoder checks. model-compatibility.json inventories weights and single-clip smoke results. GGML Tiny, Base.en and Small use pywhispercpp, CT2 Tiny uses faster-whisper INT8 and Koyal Telugu uses ONNX CPU. Vosk, additional ONNX and embedding weights are archived. Smoke outputs do not measure accuracy.
- index.html and app.js implement the UI. learn.js fits and scores classifiers. server.mjs handles loopback requests. speech.py decodes in an isolated process. build.mjs generates router.cjs and local wrappers. adapter.mjs exposes inspect(text,context) for proposals and ledger(owner) for simulation. verify.mjs runs ledger, headless Chrome and decoder checks. dependencies.json lists runtime versions. changes.json records lab-only changes. No deployment tooling.

## Workflow

Start with the eight prompts in Voice. Compare Base.en for English with Tiny, Small and Koyal on appropriate languages. Correct each recognition using what was actually spoken. Check the intent, name, integer paise and mode independently. Use the same clip for decoder comparisons. Only the latest decode is attached on review. Use fictional labels only. An example import is

    [{"text":"Who has not paid?","language":"English","intent":"pending_installments","split":"validation","fields":{},"history":[]}]

Use English, Romanized Telugu, Telugu or Mixed. Train, validation and test use lowercase split values. Use block for must-reject payments. Duplicate checks normalize case, whitespace and punctuation. Split by speaker and command family manually before training. Keep exposed regression and pilot material away from independent tests. Checkpoint comparisons require the same reviewed rows. WER and CER are aggregate edit distances divided by reference length after case and whitespace normalization. Lower is better. Entity score requires all supplied flat fields. Payment fields score individual name, paise and mode. Context tests score final intent and supplied fields after prior turns. They do not test full workflow completion. Missing labels yield no metric. Inspect failures before revising.

## Training plan

Use the i7 CPU, two threads and one decoder at a time with 16 GB RAM. No GPU required. First collect consented examples and lock a speaker-disjoint test cohort. Start with balanced examples across two or more intents. Fit the trigram Naive Bayes classifier, compare validation scores by version and review every financial miss. This fits counts and class priors. Predictions cannot authorize tools. Rule edits and vocabulary normalization change deterministic parsing. Prompt changes affect instructions only. Semantic retrieval could later rank examples using copied embeddings. These three alternatives are separate from classifier fitting. Supervised neural fine-tuning, parameter-efficient adapters and speech model updates are deferred pending suitable licensed training checkpoints, consent, memory benchmarks and approval. Inference weights alone are insufficient. No paid API or additional download.

## Verification and future integration

With the server stopped run

    node build.mjs
    node scripts/local-conversation.mjs --frozen --resume
    node scripts/local-safety.mjs
    node verify.mjs

The setup reproduced 2950/3000 development, 1000/1000 exposed, 500/500 safe, 180/180 extracted and 100/100 ambiguous blocked. These tests cover parsing only. Simulator checks cover same names, multiple tickets, replay, owner separation, overpayment and consent filtering. Payments require an eligible ticket and a single-use review within 60 seconds. Session reports aggregate all demo groups. Liftings and payouts are read-only fixtures. Reminder previews never dispatch. No RLS, concurrency, accounting parity or production compatibility claim.

After independent verification, create a new version in the lab. Regenerate changes and dependencies, record checkpoint and dataset hashes, model licenses, CPU latency and memory and compare by cohort. Review inspect output against the original plan schema. Never integrate ledger or local simulated identity. Keep original Owner verification, RLS, RPC validation, audit and explicit confirmation. Require zero unsafe changes, no text regression and held-out speech and financial checks. Run the complete original suite and authorized isolated integration checks only after explicit Owner approval. Review a narrow diff before any transfer. Roll back by disabling the approved adapter and restoring the prior versioned code and model through a reviewed revert. Preserve all financial records and evidence. No integration, phase certification or phase transition here.

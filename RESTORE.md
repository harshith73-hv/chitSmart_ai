# AI Lab source distribution

Use Node 26 on Windows. From the checkout run the following for the offline simulator.

    npm.cmd install --no-save esbuild@0.25.12 zod@4.6.7
    node build.mjs
    node --input-type=module -e "import {verifyBooks} from './simulation-test.mjs'; console.log(verifyBooks())"
    node integration/test.mjs
    node server.mjs 8788

Visit http://127.0.0.1:8788 on a trusted machine. Use fictional data. This is a research snapshot. Earlier README instructions assume a provisioned workstation.

## Optional local assets

The public branch excludes model weights, private caches, recordings, raw datasets, independent labels, production adapters and historical run files. Local commit IDs in reports refer to the private workspace. Some historical links and replay commands require those assets. No production credentials are required.

    npm.cmd install --prefix .phase81-tools --no-save @huggingface/transformers@3.8.1 espeak-ng@1.0.2 wav-decoder@1.3.0 hyparquet@1.35.3 hyparquet-compressors@1.1.5

Use Python 3.12 at .phase81-tools/py312/python.exe for Windows scripts. Review the imports and storage checks in each acquisition script before installing optional dependencies or downloading. Follow LANGUAGE-SOURCES.md and language-data.py for authorized language data, then node dictionary.mjs and node language-fit.mjs. See EXTERNAL.md, external.py and external_voice.py for separate evaluation sources. Only restore data and models you have permission to use. No license for third-party assets is granted by this snapshot.

Use copies.json for relative weight locations, byte counts and hashes. Restore authorized voice assets there using scripts/phase81-asr.py and scripts/koyal_local.py as configuration references. See RESEARCH.md and semantic.mjs for embedding setup. REASONING.md documents the rejected optional Qwen configuration and its pinned downloader. Do not assume raw private inputs can be reconstructed from summary reports.

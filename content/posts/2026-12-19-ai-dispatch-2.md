---
title: "AI Dispatch #2: models that listen while they look"
date: 2026-12-19
description: Google ships Gemini Helium, OpenAI gives ChatGPT's voice mode eyes, Meta puts a 30B agent model under Apache 2.0, Thinking Machines opens a preview, and Anthropic offers $100M to test biology leads Claude found. The 17 and 18 December releases.
section: dispatch
tags: [google, openai, meta, thinking-machines, anthropic, open-weights, voice-ai]
sources:
  - title: "Google: Introducing Gemini Helium (18 Dec 2026)"
    url: https://blog.google/innovation-and-ai/models-and-research/gemini-models/introducing-gemini-helium/
  - title: "OpenAI: Introducing GPT-Live-1.2 (18 Dec 2026)"
    url: https://openai.com/index/introducing-gpt-live-1-2/
  - title: "Meta: Muse Glimmer 1.5 (18 Dec 2026)"
    url: https://research.meta.ai/blog/muse-glimmer-1-5
  - title: "Thinking Machines Lab: Inkling Interaction (17 Dec 2026)"
    url: https://thinkingmachines.ai/news/inkling-interaction/
  - title: "TechCrunch: Thinking Machines launches its real-time AI model in limited preview (17 Dec 2026)"
    url: https://techcrunch.com/2026/12/17/thinking-machines-launches-its-real-time-ai-model-in-limited-preview-about-seven-months-after-first-showing-it
  - title: "Anthropic: Claude Conjectures (17 Dec 2026)"
    url: https://www.anthropic.com/conjectures
  - title: "Fortune: Anthropic's AI agents make tens of thousands of possible biology discoveries (17 Dec 2026)"
    url: https://fortune.com/2026/12/17/anthropic-claude-ai-agents-biology-discoveries-conjectures-100-million-grants/
---

Same rules as [last time](/blog/ai-dispatch-1/): everything here comes from the labs' own posts or established outlets, every source is listed at the bottom, and the small numbers in the text open the source for that claim. Where a number is the lab's own benchmark, I say so.

Last issue covered GPT-6.3 Astra, Titanium and the cryptography statement, so I'm not repeating them. This one is about the 17th and 18th, when four labs shipped something in 48 hours. Three of the four are about models that handle live audio and video.

## Google ships Gemini Helium

On 18 December, Google released Gemini Helium, which it describes as built for "speed, efficiency, and high-volume tasks." It's live in the Gemini API, Google AI Studio, Antigravity and Gemini for business. It's also in the Gemini app, where free users get it through automatic model selection. It's the default model for the new Gemini agent too. Pricing is $1.50 per million input tokens and $7.50 per million output tokens, with a 1M-token context window.[^1]

Google's own numbers say it beats its predecessor, Gemini Hydrogen: 55 vs 50 on the Artificial Analysis Intelligence Index, and 74.3% vs 67.3% on Agents' Last Exam. It says Helium matches Hydrogen's top score with over 40% fewer output tokens. Most of the cost and speed claims come from Google's internal coding tests, so treat them as the vendor's figures.[^1]

One detail I liked: Google says Helium reads the same file repeatedly 54% less often and takes fewer unrequested actions. That's a very practical way to measure an agent.[^1]

## ChatGPT's voice mode can now see

The same day, OpenAI released GPT-Live-1.2. It extends the full-duplex design of GPT-Live-1 to live video and screen sharing, so the model can "listen, speak, and see all at once." It's now the default voice model for Plus, Pro, Business and Enterprise users, and it also powers voice in Codex. Free and Go users get a variant called GPT-Live-1.2 Quip. Advanced Voice has been retired. Live video and screen sharing are on iOS and Android, and the model is in the API too.[^2]

OpenAI says it scored higher than or tied every other model it tested on 4 of 5 video benchmarks. These are OpenAI's own comparisons.[^2] OpenAI also lists the limits: the model "may make mistakes, such as missing quick movements, misreading small text, or claiming you completed a step you actually skipped."[^2]

## Meta goes Apache 2.0 with a 30B model

Meta released Muse Glimmer 1.5 on 18 December. It's a 30B dense, natively multimodal model, and it's released under Apache 2.0. It comes in full precision plus INT4 and NVFP4 quantized versions. It's on Hugging Face, with an open-source inference package called muse-inference.[^3]

The size claim matters for local use. Meta says the quantized versions need about 22 GiB for the weights plus a 1M-token KV cache. On an RTX 5090 it reports about 259 tokens per second at batch size 1 with its DFlash-2 drafters.[^3] Its benchmark table puts Glimmer 1.5 ahead of last issue's Qwen4-35B-A3B on most rows, for example 74.1 vs 63.0 on DeepSWE. These are Meta's measurements, run by Meta.[^3]

## Thinking Machines opens a preview

On 17 December, Thinking Machines Lab opened a limited preview of Inkling Interaction. It's a real-time model that listens, watches and talks at the same time, and can hand harder tasks to background agents. It has about 410B total and 11.6B active parameters.[^4]

The web demo is free for adults in the US. It needs a Tinker account and a verified payment method, and sessions are capped at 6 minutes, 15 times a day. The API is a waitlist for now, with wider access promised "in the coming months."[^4][^5]

Their benchmark: 86.9 on the Artificial Analysis speech-to-speech index vs 86.6 for Gemini 4 Live. It's a narrow lead, and a slower start: 0.55 seconds to first audio against 0.41.[^4][^5] Thinking Machines is candid about the limits. The model often waits until you've finished speaking, and the demo samples video at one frame per second, so it can miss things in between.[^4]

## Anthropic offers $100M to test what Claude found in genomes

Also on 17 December, Anthropic released Claude Conjectures, an open catalog of biology leads. Teams of Claude agents went through public genomics data for two months and produced tens of thousands of possible discoveries. Hundreds of them, reviewed by human scientists, are published for outside labs to pick up.[^6][^7]

Anthropic is offering up to $100M in grants to academic and nonprofit labs: $120,000 in cash plus $100,000 in Claude credits per accepted project. It says it will have no say in how experiments run or what gets published, and won't claim credit or IP.[^7]

The word "conjectures" is deliberate. None of these are validated yet. Anthropic says it has early lab evidence for four of them, and that some will turn out to be wrong or already known to scientists.[^6][^7]

## The thread

Last issue's pattern was frontier labs gating their most dangerous capabilities. This week's is the opposite: the capability that's spreading fastest is real-time perception. OpenAI, Thinking Machines and Google's competing Live models are all racing on models that hear and see while they respond. Both real-time models above come with the same honest caveat: they can miss fast movements. Meanwhile, Meta's Apache 2.0 release means a capable agent model now runs on one consumer GPU.

See you Wednesday.

---
title: "AI Dispatch #1: stronger models, tighter doors"
date: 2026-12-16
description: OpenAI ships GPT-6.3 Astra, Anthropic and OpenAI find weak spots in internet cryptography, Google turns Gemini into an agent and keeps its best cyber model behind a gate. The first two weeks of December in AI.
section: dispatch
tags: [openai, anthropic, google, qwen, ai-safety]
sources:
  - title: "OpenAI: GPT-6.3 Astra System Card (11 Dec 2026)"
    url: https://deploymentsafety.openai.com/gpt-6-3-astra
  - title: "OpenAI Developers on X: GPT-6.3 Astra launch post"
    url: https://x.com/OpenAIDevs/status/2131467777986945381
  - title: "Anthropic: Joint statement from Anthropic and OpenAI on recent advances in cryptography (5 Dec 2026)"
    url: https://www.anthropic.com/news/joint-statement-cryptography
  - title: "TechCrunch: Anthropic bans use of Claude to research vulnerabilities in widely used encryption (8 Dec 2026)"
    url: https://techcrunch.com/2026/12/08/anthropic-bans-use-of-claude-to-research-vulnerabilities-in-widely-used-encryption/
  - title: "Anthropic: Updating the alignment and AI R&D risk assessments from our August Risk Report (10 Dec 2026)"
    url: https://www.anthropic.com/news/risk-report-updates
  - title: "Google: Bringing the Gemini agent to businesses everywhere (9 Dec 2026)"
    url: https://blog.google/company-news/inside-google/message-ceo/gemini-agent-expansion/
  - title: "CNBC: Google overhauls its Gemini AI agent (14 Dec 2026)"
    url: https://www.cnbc.com/2026/12/14/google-gemini-ai-agent-redesign.html
  - title: "CNBC: Google launches its most powerful cyber AI model as rival labs weigh hacking risks (16 Dec 2026)"
    url: https://www.cnbc.com/2026/12/16/google-gemini-titanium-cybersecurity-ai-wiz.html
  - title: "Qwen on X: Qwen4-35B-A3B open-weight release"
    url: https://x.com/Alibaba_Qwen/status/2128672205282435077
  - title: "Hugging Face: Qwen/Qwen4-35B-A3B"
    url: https://huggingface.co/Qwen/Qwen4-35B-A3B
  - title: "CNBC: Anthropic to join Nasdaq-100 Index (3 Dec 2026)"
    url: https://www.cnbc.com/2026/12/03/anthropic-will-join-the-nasdaq-100-on-dec-21.html
---

This is the first AI Dispatch. Every post in this section is built from the labs' own announcements and reporting from established outlets, and every source is listed at the bottom. The small numbers in the text, like this one,[^3] open the source for that claim. If I couldn't confirm something from a primary source, it isn't here.

The first half of December had one clear pattern: the models got more capable, and the labs got more careful about who gets to use the most dangerous parts.

## OpenAI ships GPT-6.3 Astra

OpenAI released GPT-6.3 Astra on 11 December. It's their new flagship for coding, professional work and design. It understands audio and video natively, and in the API it costs the same as GPT-6.2 Astra. It's rolling out in ChatGPT and Codex for Plus, Pro, Business, Enterprise and Edu users.[^2]

The system card is the more interesting read.[^1] OpenAI says the model meets the **Critical** threshold for cybersecurity under its Preparedness Framework, and the High thresholds for biological and chemical capabilities and for AI self-improvement. One number stands out: in their testing, it achieved arbitrary code execution against a Chrome renderer in 90% of attempts, up from 60% for GPT-6.2 Astra. So it ships with stricter default limits on higher-risk cyber help, and OpenAI monitors how it's used.[^1]

## Anthropic and OpenAI find cracks in internet cryptography

On 5 December, Anthropic and OpenAI put out a rare joint statement. Researchers at both companies had separately found weaknesses in some of the cryptography that protects the internet. In their words, the weaknesses "are in the underlying mathematics and have always existed."[^3]

Their main reassurance: the findings don't affect NIST's post-quantum standards, and they "aren't an immediate threat to the public." Both companies are keeping the methods private. They're also pulling their own move to post-quantum cryptography forward from several years out to the first half of 2027.[^3]

Three days later, Anthropic went further. Claude now refuses research aimed at finding new ways to break widely used cryptography, including attacks on today's standard algorithms and their post-quantum replacements. The block covers Mythos 5.2, Opus 5.5 and Fable 5.2, and it applies to everyone, including users in Anthropic's own Cyber Verification Program. Ordinary encryption work, like fixing outdated cipher suites, is still allowed.[^4]

## Anthropic raises its own risk ratings

On 10 December, Anthropic updated two assessments from its August Risk Report. It now rates the catastrophic risk from automating AI research as **uncertain**, up from **low**. It also says the risk from misalignment is still low but has gone up since August. Two of the responses it lists: delaying pretraining until January, and an experimental 14-day wait before new frontier models are used for capabilities research.[^5]

It's unusual to see a lab publish an update that makes its own outlook look worse. It's worth reading in full.

## Google turns Gemini into an agent, and gates its cyber model

Google had a busy fortnight.

- **9 December:** Sundar Pichai announced the Gemini agent for businesses worldwide, inside Workspace tools like Gmail. It comes with "minis," specialised agents that act like co-workers, now in preview. Admins can also turn on Anthropic's Claude Opus 5.5 and Sonnet 5.5 inside the agent, with OpenAI models coming in preview. That puts rival labs' models inside Google's own agent.[^6]
- **14 December:** the consumer Gemini agent was overhauled. It can now make phone calls, shop online within a budget you set, watch prices and sign into websites. It's free in the US, Canada, Australia and South Korea, though payments and phone calls are US-only for now.[^7]
- **16 December:** Google announced Gemini Titanium, its most capable cybersecurity model. It finds software vulnerabilities, tests whether they can be exploited and writes the patches. It won't be generally available. Direct access is limited to a small, vetted group of partners. In one test, it found additional vulnerabilities within 10 hours in code that had already been scanned for more than 400 hours with an earlier Gemini model.[^8]

## Open weights: Qwen4-35B-A3B

Not everything was locked down. Alibaba's Qwen team released Qwen4-35B-A3B with open weights under Apache 2.0. It's a natively multimodal mixture-of-experts model with 35B parameters in total, of which only 3B are active per token, and a 1M-token context. Qwen says it beats their dense Qwen3.8-27B.[^9] The weights are on Hugging Face.[^10]

## Also worth knowing

Anthropic joins the Nasdaq-100 before the market opens on Monday, 21 December, a month after its record IPO.[^11]

## The thread

Put this fortnight together and the pattern is clear. When a model crosses a line on offensive capability, the labs now ship it with the dangerous parts behind a gate. That happened with GPT-6.3 Astra's cyber limits, Claude's cryptography block and Titanium's partner-only access. The frontier is getting stronger and less open at the same time. Meanwhile, open-weight models like Qwen4 keep raising the floor for what anyone can run.

See you Saturday.

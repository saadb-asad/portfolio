---
title: The title of the post
date: 2026-01-31
description: One or two sentences. This is the lede on the page, the snippet in search results and the summary in the RSS feed.
section: build-log
tags: [python, example]
# sources is required for dispatch posts:
# sources:
#   - title: The article or post the news comes from
#     url: https://example.com/the-article
draft: true
---

This file is a template and is ignored by the build, because its name starts with an underscore.

To write a real post:

1. Copy this file to `content/posts/2026-02-14-my-first-post.md`. The date prefix is dropped, so the page lives at `/blog/my-first-post/`.
2. Fill in the front matter above and delete the `draft: true` line.
3. Write the post below in Markdown.
4. Run `npm run build:blog`, check `blog/` and commit the result.

`section` is one of `dispatch` (AI Dispatch: AI news, which must list its `sources`), `build-log` (Build Log), `notebook` (ML Notebook: write-ups and learnings) or `lab` (Lab Notes: research in progress, never naming the topic or its aim).

Posts go live at 10 PM PKT on their date. New posts are due every Wednesday and Saturday.

## Headings, code and lists work

```python
def hello():
    return "hello"
```

- Lists, **bold**, *italics* and [links](https://saadbinasad.dev) are fine.
- Images go in `assets/` and are linked as `/assets/name.png`.

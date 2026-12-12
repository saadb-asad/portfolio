---
title: The title of the post
date: 2026-01-31
description: One or two sentences. This is the lede on the page, the snippet in search results and the summary in the RSS feed.
type: build-log
tags: [python, example]
draft: true
---

This file is a template and is ignored by the build, because its name starts with an underscore.

To write a real post:

1. Copy this file to `content/posts/2026-02-14-my-first-post.md`. The date prefix is dropped, so the page lives at `/blog/my-first-post/`.
2. Fill in the front matter above and delete the `draft: true` line.
3. Write the post below in Markdown.
4. Run `npm run build:blog`, check `blog/` and commit the result.

`type` is one of `ml` (ML write-up), `build-log`, `note` (short note) or `essay`.

## Headings, code and lists work

```python
def hello():
    return "hello"
```

- Lists, **bold**, *italics* and [links](https://saadbinasad.dev) are fine.
- Images go in `assets/` and are linked as `/assets/name.png`.

---
title: Hello, devblog
date: 2026-12-04
tags: meta, site
summary: A place for notes on what I build, what breaks, and what I learn.
---

This is the first post, so it doubles as documentation.

Posts are Markdown files in `blog/_src/`, with front matter for the title, date, tags and an optional summary. `python3 scripts/blog.py` renders them through `blog/_post.html`, rebuilds the index and the tag pages, and refreshes `sitemap.xml`. A GitHub Action runs the same command on push, so writing a post is just adding a file.

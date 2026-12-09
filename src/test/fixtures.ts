import fs from "node:fs";
import os from "node:os";
import path from "node:path";

/** Write a content/ tree into a temp dir. Keys are paths relative to content/. */
export function makeContent(files: Record<string, string>): string {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "clar-content-"));
  const content = path.join(root, "content");
  for (const [rel, text] of Object.entries(files)) {
    const full = path.join(content, rel);
    fs.mkdirSync(path.dirname(full), { recursive: true });
    fs.writeFileSync(full, text);
  }
  return content;
}

export const COURSE = `
title: { ro: Test }
description: { ro: Un curs de test. }
attribution: original
authors: [{ name: Ana }]
modules: [basics]
`;

export const MODULE = `
id: basics
title: { ro: Baze }
items: [first, quiz]
`;

export const LESSON = `---
title: Prima
description: Prima lecție.
overview: [Ceva.]
---

## Introducere

Text cu $x^2$.

## Exemplu

Vezi [quiz](/ro/test/basics/quiz/).

## Verifică-te

<Check q="q1#a" />

## Resurse suplimentare

- [extern](https://example.com)
`;

export const QUIZ = `
id: q1
questions:
  - { id: a, type: single, q: "1+1?", options: ["1", "2"], answer: 1 }
`;

export function validCourse(extra: Record<string, string> = {}) {
  return makeContent({
    "courses/test/course.yaml": COURSE,
    "courses/test/modules/01-basics/module.yaml": MODULE,
    "courses/test/modules/01-basics/first.ro.mdx": LESSON,
    "courses/test/modules/01-basics/quiz.ro.yaml": QUIZ,
    ...extra,
  });
}

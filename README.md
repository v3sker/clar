# Clar

Clear, structured courses, by students for students.

University courses that usually live as a dozen dense PDFs, rebuilt into guided lessons with practical examples, diagrams, interactive tools, quizzes and practice exams. It starts with courses from USM (Universitatea de Stat din Moldova) Moodle, always credited to their professors, and is open to courses written from scratch.

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for how the platform and its courses are built.

## Development

```bash
npm ci
npm run dev             # http://localhost:3000
npm run content:check   # validate content/ (runs before every build)
npm test                # unit tests
npm run build           # static export into out/
npm run test:e2e        # smoke tests against out/
```

Writing or porting a course: [docs/AUTHORING.md](docs/AUTHORING.md).

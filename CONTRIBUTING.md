# Contributing to @omnifolio/sec-toolkit

Thanks for your interest in contributing! Here's how to get started.

## Development Setup

```bash
git clone https://github.com/omnifolioapp/sec-toolkit.git
cd sec-toolkit
npm install
npm run build
```

## Making Changes

1. Fork the repository
2. Create a feature branch: `git checkout -b feat/my-feature`
3. Make your changes
4. Run the type checker: `npm run lint`
5. Build: `npm run build`
6. Commit with a descriptive message
7. Open a Pull Request against `main`

## Pull Request Process

- All PRs require review from a CODEOWNER
- CI must pass (type check + build on Node 18/20/22)
- Keep PRs focused — one feature or fix per PR
- Update README if adding new public API

## Code Style

- TypeScript strict mode
- Use explicit types for public API
- JSDoc comments on all exported functions and classes
- No external dependencies beyond `fast-xml-parser`

## Adding XBRL Tags

If you want to add support for new US-GAAP or IFRS tags:

1. Find the tag name in the [SEC XBRL taxonomy](https://www.sec.gov/info/edgar/edgartaxonomies.shtml)
2. Add the mapping to the appropriate `*_TAGS` record in `src/xbrl-parser.ts`
3. If needed, add a new field to the corresponding data interface in `src/types.ts`
4. Open a PR with an example of a filing that uses the tag

## Questions?

Open an issue or reach out at [omnifolio.app](https://omnifolio.app).

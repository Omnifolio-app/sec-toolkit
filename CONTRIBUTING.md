# Contributing

Thank you for your interest in contributing! This project is maintained by [OmniFolio](https://omnifolio.app).

## Getting Started

1. **Fork** the repository
2. **Clone** your fork locally
3. **Install** dependencies: `npm ci`
4. **Create a branch** for your change: `git checkout -b feat/my-feature`
5. **Make your changes** with tests
6. **Run checks** before pushing:
   ```bash
   npx tsc --noEmit   # Type check
   npm run build       # Build
   npm test            # Tests
   ```
7. **Push** and open a Pull Request

## Development

```bash
npm ci              # Install dependencies
npm run build       # Compile TypeScript
npm test            # Run tests once
npm run test:watch  # Run tests in watch mode
```

## Pull Request Guidelines

- **One PR per feature/fix** — keep changes focused
- **Add tests** for new functionality
- **TypeScript must compile cleanly** (`npx tsc --noEmit`)
- **All tests must pass** (`npm test`)
- **Follow existing code style** — consistent naming, comments, structure
- **Update the README** if your change affects the public API

## Adding XBRL Tags

If you want to add support for new US-GAAP or IFRS tags:

1. Find the tag name in the [SEC XBRL taxonomy](https://www.sec.gov/info/edgar/edgartaxonomies.shtml)
2. Add the mapping to the appropriate `*_TAGS` record in `src/xbrl-parser.ts`
3. If needed, add a new field to the corresponding data interface in `src/types.ts`
4. Open a PR with an example of a filing that uses the tag

## Reporting Issues

- Use the **bug report** template for bugs
- Use the **feature request** template for ideas
- Search existing issues before opening a new one

## Code of Conduct

Be respectful, constructive, and professional. We're all here to build great tools.

## License

By contributing, you agree that your contributions will be licensed under the [MIT License](LICENSE).

# AGENTS.md

## Commands

- Install dependencies: `bun i`
- Run unit tests: `bun test`
- Install browser for E2E tests: `bunx playwright install --only-shell chromium`
- Run E2E tests: `bun run e2e`
- Check types: `bun typecheck`
- Lint code: `bun lint`
- Lint and fix code: `bun lint --fix`

## Code style

- TypeScript strict mode
- No implicit boolean conversions
- No type coercion
- No single line if statements
- Use arrow functions for callbacks
- Use discriminated unions for type narrowing
- Avoid type casting
- Place helper functions after main functions
- Use early returns to reduce nesting
- Prefer ternary expression in TSX over guard and default operators

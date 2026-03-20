default:
    @just --list

# Start WXT dev server with HMR
dev:
    pnpm dev

# Build Chrome extension
build:
    pnpm build

# Build for a specific browser (chrome, firefox, edge)
build-browser browser:
    pnpm build:{{browser}}

# Run vitest unit tests
test:
    pnpm test

# Run vitest in watch mode
test-watch:
    pnpm test:watch

# Run vitest with coverage report
coverage:
    pnpm test:coverage

# Lint, format, and typecheck (runs all pre-commit hooks)
lint:
    pnpm lint

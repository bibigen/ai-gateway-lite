# Contributing

Thanks for taking an interest. This is a deliberately small project, so the bar for changes is "keeps it readable in one afternoon".

1. Fork / clone, `npm install`, `npm run seed`, `npm run dev`.
2. Before opening a PR: `npm run typecheck && npm run build`.
3. Keep the adapter contract in `server/src/providers/provider.interface.ts` intact — adding a provider should mean adding one adapter plus one line in `ProviderFactory`.
4. Money stays in integer micro-yuan; never introduce floating point accumulation.
5. Commit messages in English or Chinese are both fine; describe *why*, not just *what*.

Ideas that fit the project's scope: exact tokenizers, QPM/TPM rate limiting, migrations, SQL-side aggregation, integration tests for the SSE path.

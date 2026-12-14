# Contributor guidance

- Keep provider adapters separate from persistence, authentication, scheduling and application routes.
- Treat external content as untrusted. Default to disabled sources; review rights, endpoints, transport, payload limits and attribution before activation.
- Never add credentials, real account records or private context to source, tests, logs or build artefacts. Use synthetic fixtures.
- Keep changes scoped, document contract changes and test failures. Do not claim live validation from synthetic tests.
- Do not introduce services, paid dependencies, workflows or deployments without explicit review. Licence and dependency choices require maintainer approval.

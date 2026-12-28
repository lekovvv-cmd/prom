# ADR-010: Versioned APIs

Gateway routes follow `/api/<service>/v1/`. Current prefixes are
`/api/access/v1/` and `/api/projects/v1/`. The gateway strips the service name
before forwarding. Legacy compatibility aliases were retired. Unknown API
prefixes return 404. The shell serves browser routes independently.

Only the owning backend defines schemas. Store the OpenAPI snapshot and
generated TypeScript types together. Run `npm run generate:contracts` after
an API change and `npm run check:contracts` before publishing.

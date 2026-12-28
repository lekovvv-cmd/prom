# Authentication and RBAC

Demo login selects a seeded platform user. Access Service owns the stable platform-user
mapping, browser sessions, module catalog, groups, roles, permissions, signing
keys, and short-lived internal tokens. Product services never issue platform
tokens and never read the Access database.

## Browser session

The demo code/verify flow creates
a server-side browser session. The session secret is stored only in a
`HttpOnly`, `SameSite=Lax` cookie and is `Secure` in production. A readable CSRF
cookie must match `X-CSRF-Token` on state-changing requests. Sessions have idle
and absolute expiry, rotate secrets, carry `session_version`, are revoked on
logout/permission changes, and redirect only to validated local return paths.

The frontend probes the optional session with a 200 response, then receives a
short-lived bearer for product API calls. That bearer exists only in JavaScript
memory; neither it nor the privileged session secret is stored in `localStorage`.
Anonymous, expired, revoked, disabled, and open-redirect
paths fail closed. Production startup rejects insecure/default
configuration.

## Internal tokens and signing keys

Internal RS256 tokens contain `kid`, `jti`, `iat`, `exp`, issuer, explicit
audiences, permissions, user subject, external subject, and session version.
Product modules verify locally from cached JWKS and may use a stale key only
within the configured bounded outage window.

## Runtime module convention

The platform SDK owns the module ABI. A module id is lowercase kebab-case, for
example `audit-sample-module`. Its backend Python package and entry permission
are derived once as `audit_sample_module` and
`audit_sample_module.access`; its JWT audience remains the unmodified module
id. The generator writes those values to `registration.json`, the frontend
manifest, and backend configuration. The Access registration API derives the
same permission and persists its `module_id` ownership; a new module never
requires an edit to the bootstrap catalog.

Access includes all active module ids in newly issued token audiences. A module
still validates its own single audience, issuer, signature, and entry
permission locally through JWKS. Registration does not grant ordinary users
anything: role/group mutations retain their existing `session_version`
revocation behavior.

Access uses one RSA private key and publishes its public key through JWKS.
Development generates an ephemeral key at startup when none is configured;
deployments supply `ACCESS_JWT_PRIVATE_KEY` or `ACCESS_JWT_PRIVATE_KEY_FILE`.
Unknown keys, wrong issuer/audience, malformed/expired tokens, and stale JWKS
beyond the outage window are rejected. Private material is never returned by
JWKS or logged.

## Authorization

Effective permissions are:

```text
direct user roles + roles from every group membership
```

Available product modules are derived from active rows in `modules` referenced
by the effective permissions. Platform-only permissions do not create false
product modules. Module registration and role mutation enforce module/permission
integrity; dangling and cross-module permissions are rejected.

`platform.admin` is an explicit module-entry bypass. It can see and enter every
active module, including a module registered after the role was bootstrapped,
without appending a new permission to the role. This is an intentional stable
administrator capability rather than an implicit permission grant, so runtime
registration does not silently change ordinary users' sessions or increment
their session versions.

Every membership or group-role mutation increments affected users'
`session_version` and records before/after audit data. Direct and group
administration require `platform.admin`, duplicate relationships are rejected,
and the final effective platform administrator cannot be removed.

Central permissions gate module operations. Object-level ownership, state
transitions, optimistic versions, privacy, and row policies remain in the module
that owns the business object.

## Local accounts and migration

The demo seed creates a platform administrator, a project manager and an
employee. Historical project participants retain their UUIDs. Changing a demo
profile label or email never grants a platform role. The retirement migration
removes obsolete role and permission links, preserves other assignments and
groups, and increments affected session versions. Previously issued product
JWTs are locally verified until expiry. Drain old tokens or rotate the signing
key and restart verifiers in the maintenance window. Use the current audience
configuration shown in the [upgrade procedure](../operations/backups.md).

[English](SECURITY.md) | [简体中文](SECURITY.zh-CN.md)

# Security Policy

RepoPrimer reads local project documentation and Git metadata on behalf of
coding agents. Path containment, output bounding, and non-mutating behavior are
therefore security properties, not optional conveniences.

## Supported versions

RepoPrimer has not published a public release yet. After release, security
fixes will target the latest released minor line. Pre-release builds are for
evaluation and should not be treated as production-supported software.

| Version | Supported |
| --- | --- |
| Unreleased source | Best effort |
| Public releases | None yet |

## Reporting a vulnerability

Do not disclose a suspected vulnerability in a public issue, discussion, pull
request, or social-media post.

After the GitHub organization and repository are created, use GitHub's private
vulnerability reporting for `repoprimer/repoprimer`. Until that private channel
exists, contact the maintainer through a private contact method listed on the
maintainer's GitHub profile. Do not send sensitive repository contents unless
the maintainer explicitly requests a minimal encrypted sample.

Include, when possible:

- affected version or commit;
- operating system and Node.js version;
- reproduction steps using synthetic data;
- expected and observed security boundaries;
- impact and any known workaround.

The maintainers will acknowledge a complete report as soon as practical,
coordinate a fix and disclosure timeline, and credit reporters who want public
credit. No response-time guarantee is offered before the first public release.

## Security-sensitive areas

Reports are particularly useful for:

- reading outside a registered project root;
- path traversal or symlink escape;
- unintended writes or Git mutations from MCP tools;
- command or argument injection through project metadata;
- unbounded output or denial-of-service inputs;
- leaking local paths or document contents to a network destination;
- dependency or package-publishing compromise.

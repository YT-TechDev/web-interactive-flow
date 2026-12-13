# Release operation checklist

ADR-0027 requires the tagged commit to be the current main commit at publication time. The final publication step fetches the current remote main and refuses publication if the qualified checkout differs, or if fetching or resolving the commit fails.

Before publishing a GitHub Release:

- Confirm the exact qualified release commit, version, successful main CI, registry vacancy, and Trusted Publisher configuration.
- Coordinate an exclusive release window: pause all merges and other main updates before publishing the GitHub Release, and keep main unchanged until npm publication finishes or the release workflow has definitively stopped.
- Do not move the release tag, weaken branch protections, or bypass the release workflow.
- Confirm the release workflow result, registry version, and provenance before resuming normal work.

The final fetch and npm publication are separate operations in separate systems. This check narrows the race window but cannot guarantee atomic equality across GitHub and npm. Workflow concurrency serializes release runs, not changes to main. The release window is an explicit Owner operational requirement, not an automated lock.

If main changes or the final check cannot establish identity, stop and requalify the intended release commit. Do not retry publication from a stale checkout or bypass the guard.

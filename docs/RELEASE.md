# Release runbook

The release cycle has one required local gate. Publication and deployment then validate their own effects.
Do not repeat package installation, browser suites, public downloads, route crawls, or registry journeys
after the same evidence has already passed.

## Prepare once

Use Node.js 24.18.0 or newer on a clean feature branch. Set the release in the package, the skill metadata
and both plugin manifests, including the marketplace entry. Keep direct dependency versions exact and
the lockfile current. The snapshot command in the skill pins Playwright to the project version.
Run the local checks before committing.

```sh
pnpm format
pnpm verify
git status --short
```

`pnpm verify` is the required pre-release gate. It checks generated authoring projections, strict types,
lint, formatting, unit tests, the npm inventory, sensitive-byte scans, and a clean installed-package consumer
whose output is opened through `file://` in Chromium. The full Testfold E2E suite runs in the separate
nightly workflow `.github/workflows/e2e.yml` or by manual dispatch; it does not block this release.
The required gate writes the accepted tarball identity to
`test-results/package/candidate-evidence.json`.

Both `pnpm verify` and standalone `pnpm pack:check` build once and check the generated files.
Only one gate can run in a checkout at a time. A new run retires the previous handoff before building.
Each accepted archive stays under `test-results/package/<sha256>/` with its latest evidence.
Identical archives share one copy. In command transcripts, `<work>` and `<consumer>` denote temporary
locations. The gate removes the extracted package, isolated installation, npm caches and external skill
workspace on success, failure or interruption. After a forced stop, rerun the gate once the previous
processes have exited. It reclaims its abandoned workspace and leaves earlier candidates intact.
If the gate reports an uncertain child identity, check that the interrupted run and its children have
stopped before removing only the indicated `.starting` file and retrying. The stable handoff becomes
available after cleanup succeeds.

If `verify` passes and the release commit does not change afterward, do not run its constituent checks again.
Create the pull request, merge it, and bind the release to that exact merge commit. A documentation-only
merge commit does not require rebuilding the same candidate when its tree matches the reviewed head.

## Publish

Read the accepted candidate record once:

```sh
candidate_record="$(pwd)/test-results/package/candidate-evidence.json"
candidate_path="$(node -e 'const r=require(process.argv[1]); process.stdout.write(r.tarball.path)' "$candidate_record")"
candidate_sha256="$(node -e 'const r=require(process.argv[1]); process.stdout.write(r.tarball.sha256)' "$candidate_record")"
test -f "$candidate_path"
test -n "$candidate_sha256"
```

Verify that `origin/main` points to the accepted merge commit. Create an annotated tag on that commit and
push it from a clean feature branch: the
pre-push hook rejects pushes while `main` is checked out, including tag pushes. The `GitHub Release` workflow
(`.github/workflows/release.yml`) checks that the tag matches the package version, refuses personal paths and
credentials, runs `pnpm verify`, refuses to replace an existing release, and creates one GitHub Release whose
only binary asset is the accepted tarball, with a description ending in `[Made with Moira](https://moira-mcp.com/)`.

```sh
git fetch origin main
accepted_merge_commit="$(git rev-parse origin/main)"
version="$(node -p 'require("./package.json").version')"
git tag -a "v$version" "$accepted_merge_commit" -m "agentic-report $version"
git push origin "v$version"
gh run watch "$(gh run list --workflow release.yml --limit 1 --json databaseId --jq '.[0].databaseId')" --exit-status
```

Set `release_sha256` to the accepted SHA-256 from the workflow's last step ("Report the accepted asset identity").
Use that release asset digest for publication. The earlier local digest describes the local build.

Dispatch the trusted OIDC workflow. It downloads the canonical GitHub Release asset, verifies the supplied
SHA-256 and package/tag identity, and publishes those exact bytes. A successful workflow is the publication
gate; do not duplicate it with a second download or isolated install.

```sh
gh workflow run publish-npm.yml --ref main -f tag="v$version" -f sha256="$release_sha256"
gh run list --workflow publish-npm.yml --limit 1 --json databaseId,status,conclusion,headSha,url
gh run watch "<databaseId>" --exit-status
npm view agentic-report dist-tags version --json
```

Continue only when the workflow succeeds and both `latest` and `version` match `$version`. Do not run
`npm publish` locally and do not move or overwrite a public tag or release asset.

## Deploy

Deploy the same merge commit through the repository contract:

```sh
pnpm deploy:prod
infra-tools status agentic-report --server witqq.ru --remote-dir /opt/agentic-report --config .deploy-config.json
```

The deployment command builds the staged site, records the package version and source revision in
`release.json`, uploads the image, starts the Compose service, and owns its health check. If it fails, inspect
that stage and repair its root cause; do not rerun `pnpm verify` unless the repair changes repository bytes.

After a healthy deploy, perform one public smoke test:

```sh
curl --fail --silent --show-error https://agentic-report.witqq.dev/release.json
curl --fail --silent --show-error --output /dev/null https://agentic-report.witqq.dev/
curl --fail --silent --show-error https://agentic-report.witqq.dev/robots.txt
curl --fail --silent --show-error --output /dev/null https://agentic-report.witqq.dev/sitemap.xml
```

Confirm `release.json` reports the expected package version and the accepted merge commit, the landing returns HTML over
trusted TLS, `robots.txt` names the absolute sitemap and `sitemap.xml` is served, and then record the
deployment in the operator's deployment inventory, which lives outside this repository. This single smoke checks
the public route and deployed identity; route construction and the installed-package browser smoke were
already covered by `pnpm verify`, while the full browser suite runs nightly or by manual dispatch.

## Failure handling

Stop at the failed stage, inspect its own logs or structured result, and fix the owning source or automation.
Repeat only the affected gate and every later stage. Run the full `pnpm verify` again only when repository
bytes changed. Never turn a failed release into a pass by moving a tag, replacing an immutable asset,
weakening TLS, bypassing package identity, or editing evidence.

External push, GitHub Release creation, npm publication, deployment, and community listing changes require
the caller's authorization. The repository metadata exposes the skill to compatible installers; no separate
community listing claim is part of the release gate.

# Contributing to FrameTern

## Run the checks

Clone the repository and use Node 22 LTS (22.13 or newer). From the root, run:

```sh
npm test
npm pack --dry-run --ignore-scripts
```

The host tests use Node's built-in test runner and synthetic data. They run from a fresh checkout without installing mobile dependencies. For camera changes, [run the native example](./example/README.md). Use a model you own or a public model whose terms allow your use. Keep weights and private camera footage outside Git.

## Work on an issue

Search the issues for your symptom. Include versions and reproducible steps in a bug report. Comment before starting a larger fix so maintainers can coordinate. Collaborators can push a topic branch. Other contributors can fork the repository and open a PR targeting `uskhaan/frametern:main`.

1. Branch from current main. Use a descriptive name such as `fix/rotated-boxes`.
2. Reproduce the issue and make the smallest change that addresses it. Add a regression test when it can capture the failure.
3. Run the host checks. For camera-specific changes, record results from an affected device using the example app.
4. Open a PR with the issue number, verification steps and known limitations. A second maintainer reviews it. Merge after the required checks and approval.
5. Close the issue on merge with a closing keyword such as `Fixes #123`. Add the released version to the issue when it becomes available.

## Publish a release

A maintainer with npm publishing rights does the release. GitHub collaborator access and npm publishing access are managed separately.

1. Open a release PR updating `version` in the root package manifest and lockfile. Refresh the example lockfile's local FrameTern version. List user-facing changes and test results in the PR.
2. After merge, check out the merged commit on a clean main branch. Run `npm test`, `npm pack` and inspect the tarball with `tar -tzf <tarball>`. Confirm the intended README and example are present and the package contains no model weights.
3. Run `npm whoami`, then `npm publish ./<tarball> --access public --tag latest`. Complete npm's account challenge in your own browser.
4. Check `npm view frametern@latest version` and install the exact version in a fresh consumer app. Tag the verified source commit `v<version>` and publish GitHub release notes linking the fixed issues.

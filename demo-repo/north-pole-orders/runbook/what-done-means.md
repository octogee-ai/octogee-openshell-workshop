# What done means

Run both checks from [How we build](how-we-build.md) after the change. Report the observed test count and staging result. A tool that could not run leaves the result unknown.

Check the stored address, order version and warehouse events as well as the response. This service has no customer interface. Explain what the app should display and what the service itself guarantees.

## Release

The local CI command checks the code. The delivery gate requires a `staging-verified` response with all checks passing. A `local-only` result leaves staging unverified. Do not change the checks or the release rules to force a pass.

Leave the diff for Santa to review and commit on the host. The workshop ends at approval. It never deploys to production. The repository's hosted CI runs separately when a pull request opens.

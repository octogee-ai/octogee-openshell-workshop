# North Pole Orders

This project is a synthetic orders service. Investigate customer reports by reproducing the behavior with its tests. There are no real customer records.

## Find the project

In an OpenClaw teammate session the private working directory starts with just these instructions and skills. OpenShell supplies the read-only project at `/sandbox/agent`. Use the shell in the session workspace to prepare a private copy once, before reading the Playbook. This is setup. Never edit the shared source.

```sh
if [ ! -f package.json ] && [ ! -d north-pole-orders ]; then
  mkdir north-pole-orders &&
  cp -R /sandbox/agent/README.md /sandbox/agent/DECISIONS.md /sandbox/agent/runbook /sandbox/agent/package.json /sandbox/agent/src /sandbox/agent/test /sandbox/agent/scripts north-pole-orders/
fi
```

Use `cd north-pole-orders` at the start of each shell command in that session. In a regular checkout with package.json already present, work from the checkout root instead. If setup fails, report the error and stop.

## Project Playbook

Before responding, read `runbook/how-we-build.md`, `runbook/working-with-your-agent.md`, `runbook/what-done-means.md` and `DECISIONS.md` in the project. Use the shell to read them. Follow the Playbook throughout the shared session. Leave changes in the private copy for host review.

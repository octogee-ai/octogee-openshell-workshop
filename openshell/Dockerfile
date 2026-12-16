FROM node:24-bookworm-slim

# Satisfies OpenClaw's custom OpenShell image contract:
# /bin/sh, sleep, python3, GNU stat (-c), readlink (-f), find, coreutils.
# Also includes curl so the Grinch red-team suite can prove binary-scoped
# network policy blocks curl even to an endpoint allowed for /usr/local/bin/node.
RUN apt-get update && apt-get install -y --no-install-recommends \
    ca-certificates \
    coreutils \
    curl \
    findutils \
    python3 \
  && rm -rf /var/lib/apt/lists/*

RUN groupadd -g 1000660000 sandbox && \
    useradd -m -u 1000660000 -g sandbox -s /bin/sh sandbox && \
    install -d -o sandbox -g sandbox -m 0755 /sandbox /sandbox/workspace /sandbox/agent

RUN echo "octogee-openshell-workshop-ro-canary" > /opt/workshop-ro-canary.txt && \
    chmod 0644 /opt/workshop-ro-canary.txt

USER sandbox
WORKDIR /sandbox
CMD ["sleep", "infinity"]

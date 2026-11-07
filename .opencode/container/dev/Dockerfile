# Development container
# Provides the .NET SDK and OpenCode CLI, with source code mounted under /source.

FROM alpine:3.24

RUN apk upgrade --no-cache

RUN apk add --no-cache \
    nodejs \
    npm \
    git \
    ripgrep \
    curl \
    bash && \
    rm -f /sbin/apk /sbin/apk.static && \
    rm -rf /etc/apk /var/cache/apk /var/lib/apk

RUN echo $SHELL

WORKDIR /source

ENV PATH="/root/.opencode/bin:/root/.local/bin:${PATH}"

# Install OpenCode and Claude CLI.
RUN curl -fsSL https://opencode.ai/v2/install | bash
RUN curl -fsSL https://claude.ai/install.sh | bash

ENV SHELL="/bin/bash"

ENTRYPOINT [ "/bin/bash" ]
CMD [ "-l", "-c", "echo 'Source mounted at /source. Run \"opencode\" or \"claude\" to start coding.'; exec /bin/bash" ]

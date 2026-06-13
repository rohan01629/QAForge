FROM mcr.microsoft.com/playwright:v1.44.0-jammy

RUN useradd -m -u 1001 qaforge

WORKDIR /workspace

COPY entrypoint.sh /entrypoint.sh
RUN chmod +x /entrypoint.sh

USER qaforge

ENTRYPOINT ["/entrypoint.sh"]

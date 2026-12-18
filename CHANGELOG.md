# Changelog

All notable changes to this project are documented here. Format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [1.0.0] - 2026-12-18

### Added

- OpenAI-compatible `/v1/chat/completions` (JSON + SSE streaming) and `/v1/models`
- Provider adapters for OpenAI-compatible APIs, Anthropic Claude, and an offline Mock channel
- Priority groups + weighted routing + automatic failover chain
- API Key (SHA-256) auth for the gateway, JWT auth for the console
- Integer micro-yuan metering & billing with transactional conditional balance updates
- Request logs, overview statistics, and a Vue 3 + Element Plus admin console with an SSE playground
- npm workspaces monorepo, CI, multi-stage Dockerfile, docker-compose, bilingual docs

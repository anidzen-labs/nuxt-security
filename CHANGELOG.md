# Changelog

All notable changes to this project are documented in this file.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [Unreleased]

## [1.4.0] - 2026-12-29

### Security

- The nonce went to every `<script` of the finished page, the ones that arrived through `v-html` included, so the policy did not stop them. The markup of the app gets no nonce now, and only real tags are marked, not text inside an attribute, a comment or a `<title>`.
- A CSP source with `;` in it is dropped.

### Changed

- Needs Node 22 or newer. Built against Nuxt 4.7.

## [1.3.0] - 2026-12-03

### Added

- `mediaSrc` sets `media-src` (`'self' blob:` and the listed origins, `NUXT_SECURITY_CSP_MEDIA_SRC` at
  run time): video and audio from the app's own storage play without opening `default-src`.

## [1.2.0] - 2026-10-06

### Added

- The `security:csp` Nitro hook receives the policy of each response before it is written, so an
  app can add a source from its own runtime config, such as the origin of the app it frames, without
  a second env variable that can drift from the first.

## [1.1.1] - 2026-10-04

### Fixed

- A script another module adds in its own `render:html` hook after this one, such as
  `window.__NUXT_SITE_CONFIG__` from `nuxt-site-config`, went out without the nonce and was blocked.
  The nonce is now put on the final HTML in `render:response`.

## [1.1.0] - 2026-10-04

### Added

- `event.context.securityFrameAncestors` overrides `frame-ancestors` for one response, so a
  middleware can let a single page be framed by a known parent while the rest stay `'none'`.

## [1.0.0] - 2026-10-04

### Added

- Static security headers on every route through `routeRules`: `X-Content-Type-Options`,
  `Referrer-Policy`, `Permissions-Policy`, `Cross-Origin-Opener-Policy`, `frame-ancestors` with
  `X-Frame-Options` where it can express the rule, and optional `no-store` pages with cached
  hashed assets.
- A Content-Security-Policy with a nonce drawn per response and put on every script and module
  preload of the page, `'strict-dynamic'` for the chunks they load, and sources overridable per
  environment through runtime config. Off under `nuxt dev`.

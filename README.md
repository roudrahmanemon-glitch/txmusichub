# TX GAMING Music Hub

Source mirror and migration workspace for the TX GAMING Music Hub.

## Current live application
- Hatchable production site: https://tx-gaming-free.hatchable.site
- Original project name: TX GAMING Free Music Hub

## Migration status
This repository is being populated from the existing Hatchable project as a source backup. The original API handlers use the Hatchable runtime and SDK. They are not directly runnable on Render as a normal Node.js service.

Before production deployment, the migration must:
1. Port API handlers to a Node.js HTTP server and PostgreSQL client.
2. Replace Hatchable admin authentication with secure Render-compatible authentication.
3. Migrate the tracks, videos, and monetization data to a Render PostgreSQL database.
4. Move user-uploaded audio, covers, and video objects from Hatchable storage to a persistent object-storage provider.
5. Update public URLs, SEO canonical links, sitemap, and service-worker cache rules.
6. Verify public playback, admin access, uploads, licensing metadata, and monetization request handling.

## Important
- The existing Hatchable site remains the production site until the Render version passes verification.
- MP3 and other binary media are not included in this text-source mirror. They require a separate authorized storage migration.
- Do not deploy this raw source mirror to Render yet; the Hatchable SDK routes need to be ported first.
- Only upload music and artwork that TX GAMING owns or has permission to distribute.

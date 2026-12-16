# Threstore Web — Static Demo

A static snapshot of the **Threstore** game store platform, built to run on GitHub Pages.

**Live demo:** https://threstore-studio.github.io/threstore-web/

![Threstore static demo](docs/screenshot.png)

## About

This repository contains a read-only, pre-rendered version of the full Threstore web application. It is generated from the Flask server with a seeded demo database, so every page can be browsed without a backend — no database, no Python process, no login required.

The snapshot includes:

- **Store** — home page, featured carousel, specials, new releases, category pages, search, 12 demo games (including two coming-soon titles and a software product)
- **Game pages** — screenshots, reviews with developer replies, achievements, system requirements, DLC and pricing panels
- **Community** — discussion topics, guides and workshop items
- **Player area** — library, wishlist, cart, orders, wallet with transactions, points shop
- **Social** — friends list with presence, private chat threads
- **Admin console** — dashboard, users, games, reviews, orders, top-ups, payouts, keys, notices and site settings
- **Developer portal** — team overview, store page editor, pricing, builds, analytics, reviews, announcements, promotions, achievements and keys

## Notes

- This is a **static demo**. Login, registration, purchases, downloads and form submissions are intentionally disabled; clicking them shows a short notice.
- All accounts, games, reviews and transactions are fictional demo data created for presentation.
- Page-to-page navigation and the original responsive layout (phone / tablet / desktop) work as in the real app.
- A floating badge in the bottom-right corner marks the site as a static demo and links back to the source repository.

## Related repositories

| Repository | Description |
| --- | --- |
| [Threstore](https://github.com/Threstore-Studio/Threstore) | Flask store platform (server, templates, deployment) |
| [Threstore-App](https://github.com/Threstore-Studio/Threstore-App) | Electron desktop client |
| **Threstore-Web** | This repository — static demo for GitHub Pages |

## License

[MIT](https://github.com/Threstore-Studio/Threstore/blob/main/LICENSE) © Threstore Studio

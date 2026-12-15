# Signal Desk

A small news intelligence app built for the engineering case study. Search recent coverage, open the publisher's original report, ask OpenAI for a concise summary and sentiment read, then revisit saved analyses in your briefing.

## App preview

![Signal Desk news feed and briefing](docs/signal-desk-homepage.png)

## Run locally

The app uses Python's standard library and SQLite; there are no Python or JavaScript packages to install.

1. Copy `.env.example` to `.env` and add your GNews API key and the OpenAI API key supplied for the case study.
2. Run `python3 server.py` from this directory.
3. Open [http://127.0.0.1:8000](http://127.0.0.1:8000).

The news feed uses GNews.io only. Its API key is read from `GNEWS_API_KEY` and sent from the server in the `X-Api-Key` header; it is never sent to the browser. Top headlines and searches are cached for five minutes to conserve the daily request quota. Summary and sentiment analysis use the OpenAI Responses API. The model defaults to `gpt-6-luna`, and can be changed with `OPENAI_MODEL`.

## How it works

- `GET /api/news?q=...` calls the GNews Search endpoint; without a query it calls Top Headlines. The app maps GNews article IDs, publisher URLs, images, descriptions, and content into its feed model.
- `POST /api/analyses` tries the publisher URL from GNews for article text, then uses GNews content or description as a fallback. The coverage label identifies which text was used. GNews free-plan content is limited to 250 characters, so full article text depends on publisher-page access or the GNews plan. A new analysis returns `201 Created` with a `Location` header; analysing the same story again refreshes the existing record and returns `200 OK`.
- `PUT /api/analyses/:id` refreshes an existing analysis. The article ID in the request must match the analysis resource.
- `GET /api/analyses?limit=20&cursor=...` returns a page of saved briefing items, the total count, and an opaque `next_cursor`. The limit is 1–50; omit the cursor for the first page. `GET /api/analyses/:id` returns one saved analysis.
- `DELETE /api/analyses/:id` removes one analysis. `DELETE /api/analyses` clears the briefing; the app asks for confirmation before using this collection-level delete.
- Analyses are keyed by the GNews article ID (or a URL hash when GNews omits it), so the same story refreshes its saved read instead of creating a duplicate.
- The server serves the static interface and API from one process, which keeps local setup and deployment small.

All API responses use JSON. Invalid request data and cursors return `400`, missing analysis resources return `404`, identity conflicts return `409`, GNews quota exhaustion returns `429`, and provider failures return `502` or `503` depending on the cause. The full request and response contract is documented in [openapi.yaml](openapi.yaml).

## Hosting

Run `python3 server.py` with `HOST=0.0.0.0`, set `GNEWS_API_KEY` and `OPENAI_API_KEY`, and expose the configured `PORT`. On a host with ephemeral filesystems, mount persistent storage and set `DATABASE_PATH` to a file on that mounted volume so the SQLite briefing survives restarts. Keep `.env` out of version control.

### Vercel

The repository includes a Vercel Python Function entry point and routes the static interface and `/api/*` requests through it. Import the repository in Vercel and set `GNEWS_API_KEY` and `OPENAI_API_KEY` in the project environment variables. `OPENAI_MODEL` is optional. The default SQLite database is placed in `/tmp`, which Vercel does not preserve between function instances; use an external database before relying on saved briefings in production.

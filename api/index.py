"""Vercel entry point for the existing HTTP request handler."""

import server


server.DB_PATH = server.Path(
    server.os.getenv("DATABASE_PATH", "/tmp/signal-desk.sqlite3")
)
server.OPENAI_MODEL = server.os.getenv("OPENAI_MODEL", server.OPENAI_MODEL)
server.OPENAI_BASE_URL = server.os.getenv(
    "OPENAI_BASE_URL", server.OPENAI_BASE_URL
).rstrip("/")
server.init_db()


class handler(server.AppHandler):
    """Expose the app's routes as a Vercel Python Function."""

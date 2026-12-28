import asyncio
import json

from app.core.config import settings
from app.rag.retrieval import index_cultural_corpus


async def _run_reindex() -> dict[str, object]:
    return await index_cultural_corpus(cfg=settings, recreate=True)


def main() -> None:
    """CLI entrypoint to build or rebuild the ChromaDB semantic index."""
    result = asyncio.run(_run_reindex())
    print(json.dumps(result, indent=2))


if __name__ == "__main__":
    main()

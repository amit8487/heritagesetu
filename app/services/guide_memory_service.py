import secrets

from fastapi import HTTPException, status
from sqlmodel import select
from sqlmodel.ext.asyncio.session import AsyncSession

from app.api.dependencies import GuidePrincipal
from app.core.config import settings
from app.models import GuideConversation, GuideMessage, GuideMessageRole, utc_now

_MAX_SUMMARY_CHARS = 1500


async def get_or_create_conversation(
    session: AsyncSession,
    principal: GuidePrincipal,
    conversation_id: str | None,
) -> GuideConversation:
    """Load an owner-verified conversation or create a new isolated session."""
    if conversation_id is None or not conversation_id.strip():
        conversation = GuideConversation(
            conversation_id=secrets.token_urlsafe(24),
            owner_key=principal.owner_key,
        )
        session.add(conversation)
        await session.flush()
        return conversation

    cleaned_id = conversation_id.strip()
    conversation = await session.get(GuideConversation, cleaned_id)
    if conversation is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Conversation not found.",
        )
    if conversation.owner_key != principal.owner_key:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You do not have access to this conversation.",
        )
    return conversation


async def load_recent_messages(
    session: AsyncSession,
    conversation_id: str,
    max_turns: int | None = None,
) -> list[GuideMessage]:
    """Return bounded chronological recent messages for a conversation."""
    limit = (max_turns or settings.rag_memory_max_turns) * 2
    stmt = (
        select(GuideMessage)
        .where(GuideMessage.conversation_id == conversation_id)
        .order_by(GuideMessage.message_id.desc())
        .limit(limit)
    )
    rows = list((await session.exec(stmt)).all())
    rows.reverse()
    return rows


def _compact_summary(existing_summary: str, pruned: list[GuideMessage]) -> str:
    """Append pruned user topics to a bounded conversation summary."""
    snippets = [
        msg.standalone_query or msg.original_text
        for msg in pruned
        if msg.role == GuideMessageRole.USER
    ]
    if not snippets:
        return existing_summary
    addition = " | ".join(s.strip() for s in snippets if s.strip())
    combined = f"{existing_summary} | {addition}".strip(" |") if existing_summary else addition
    if len(combined) > _MAX_SUMMARY_CHARS:
        combined = combined[-_MAX_SUMMARY_CHARS:]
    return combined


async def append_turn(
    session: AsyncSession,
    conversation: GuideConversation,
    original_question: str,
    standalone_query: str,
    answer_text: str,
    max_turns: int | None = None,
) -> None:
    """Persist user + assistant messages and enforce bounded retention."""
    now = utc_now()
    session.add(
        GuideMessage(
            conversation_id=conversation.conversation_id,
            role=GuideMessageRole.USER,
            original_text=original_question,
            standalone_query=standalone_query,
            created_at=now,
        )
    )
    session.add(
        GuideMessage(
            conversation_id=conversation.conversation_id,
            role=GuideMessageRole.ASSISTANT,
            original_text=answer_text,
            standalone_query=None,
            created_at=now,
        )
    )
    conversation.updated_at = now
    await session.flush()

    max_messages = (max_turns or settings.rag_memory_max_turns) * 2
    all_messages = list(
        (
            await session.exec(
                select(GuideMessage)
                .where(GuideMessage.conversation_id == conversation.conversation_id)
                .order_by(GuideMessage.message_id.asc())
            )
        ).all()
    )
    if len(all_messages) > max_messages:
        excess = len(all_messages) - max_messages
        pruned = all_messages[:excess]
        conversation.summary = _compact_summary(conversation.summary, pruned)
        for msg in pruned:
            await session.delete(msg)

    session.add(conversation)
    await session.flush()

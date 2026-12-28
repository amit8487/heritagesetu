from datetime import datetime
from enum import Enum

from sqlmodel import Field, Relationship, SQLModel

from app.models.order import utc_now


class GuideMessageRole(str, Enum):
    """Message author roles stored in guide conversation history."""

    USER = "user"
    ASSISTANT = "assistant"


class GuideConversation(SQLModel, table=True):
    """Owner-bound cultural guide conversation session."""

    __tablename__ = "guide_conversations"

    conversation_id: str = Field(primary_key=True, max_length=64)
    owner_key: str = Field(index=True, max_length=255)
    summary: str = Field(default="")
    created_at: datetime = Field(default_factory=utc_now)
    updated_at: datetime = Field(default_factory=utc_now)

    messages: list["GuideMessage"] = Relationship(
        back_populates="conversation",
        sa_relationship_kwargs={"cascade": "all, delete-orphan"},
    )


class GuideMessage(SQLModel, table=True):
    """Single turn entry in a guide conversation with internal query rewrite."""

    __tablename__ = "guide_messages"

    message_id: int | None = Field(default=None, primary_key=True)
    conversation_id: str = Field(
        foreign_key="guide_conversations.conversation_id",
        index=True,
        max_length=64,
    )
    role: GuideMessageRole = Field(index=True)
    original_text: str
    standalone_query: str | None = Field(default=None)
    created_at: datetime = Field(default_factory=utc_now)

    conversation: "GuideConversation" = Relationship(back_populates="messages")

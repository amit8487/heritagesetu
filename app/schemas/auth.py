from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, EmailStr, Field

from app.models.artisan import SellerVerificationStatus

LoginRole = Literal["consumer", "seller", "artisan", "admin"]
TokenRole = Literal["consumer", "seller", "admin"]


class ConsumerRegisterRequest(BaseModel):
    """Payload to register a new consumer account."""

    model_config = ConfigDict(extra="forbid")

    name: str = Field(min_length=1, max_length=120)
    email: EmailStr
    password: str = Field(min_length=6, max_length=128)


class SellerRegisterRequest(BaseModel):
    """Payload to register a new artisan seller account."""

    model_config = ConfigDict(extra="forbid")

    name: str = Field(min_length=1, max_length=120)
    email: EmailStr
    password: str = Field(min_length=6, max_length=128)
    district: str = Field(min_length=1, max_length=120)
    craft: str = Field(min_length=1, max_length=120)
    personal_story: str = Field(default="", max_length=2000)
    credential_summary: str = Field(default="", max_length=1000)


class LoginRequest(BaseModel):
    """Role-disambiguated login payload."""

    model_config = ConfigDict(extra="forbid")

    email: EmailStr
    password: str = Field(min_length=1, max_length=128)
    role: LoginRole


class ConsumerPublic(BaseModel):
    """Consumer registration response without credentials or internal numeric ID."""

    model_config = ConfigDict(from_attributes=True)

    public_id: UUID
    name: str
    email: str


class ArtisanPublic(BaseModel):
    """Artisan registration response without credentials or internal numeric ID."""

    model_config = ConfigDict(from_attributes=True)

    public_id: UUID
    name: str
    email: str
    district: str
    craft: str
    personal_story: str
    credential_summary: str
    verification_status: SellerVerificationStatus


class TokenResponse(BaseModel):
    """Signed JWT bearer token response."""

    access_token: str
    token_type: Literal["bearer"] = "bearer"
    role: TokenRole

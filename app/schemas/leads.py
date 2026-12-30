import re
from typing import Annotated

from pydantic import BaseModel, Field, ConfigDict, EmailStr, AfterValidator, field_validator
from app.models.leads import StatusLeads
from datetime import datetime


def normalize_phone(value: str) -> str:
    """Remove mascara/espacos e valida que restaram de 9 a 11 digitos."""
    digits = re.sub(r"\D", "", value)
    if not 9 <= len(digits) <= 11:
        raise ValueError("Telefone deve conter entre 9 e 11 digitos")
    return digits


# Aceita "(11) 98842-7310" e persiste "11988427310".
Phone = Annotated[str, AfterValidator(normalize_phone)]


class LeadBase(BaseModel):
    name: str = Field(min_length=3, max_length=100)
    email: EmailStr
    phone: Phone | None = None
    company_id: int | None = None
    subject: str = Field(min_length=3, max_length=100)
    description: str | None = Field(default=None, min_length=3, max_length=500)
    estimated_value: float = Field(ge=0)
    status: StatusLeads = Field(default=StatusLeads.NEW)

    @field_validator("company_id", mode="before")
    @classmethod
    def zero_to_none(cls, value):
        return None if value == 0 else value

class LeadCreate(LeadBase):
    pass

class LeadUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=3, max_length=100)
    email: EmailStr | None = None
    phone: Phone | None = None
    company_id: int | None = None
    status: StatusLeads | None = None
    subject: str | None = Field(default=None, min_length=3, max_length=100)
    description: str | None = Field(default=None, min_length=3, max_length=500)
    estimated_value: float | None = Field(default=None, ge=0)
    is_active: bool | None = None

    @field_validator("company_id", mode="before")
    @classmethod
    def zero_to_none(cls, value):
        return None if value == 0 else value

class LeadResponse(BaseModel):
    id: int
    name: str
    email: EmailStr
    phone: str | None
    company_id: int | None
    user_id: int
    subject: str
    description: str | None
    estimated_value: float | None
    status: StatusLeads
    created_at: datetime
    updated_at: datetime | None
    is_active: bool

    model_config = ConfigDict(from_attributes=True)
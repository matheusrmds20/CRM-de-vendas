from datetime import datetime
from pydantic import BaseModel, ConfigDict, Field
from validate_docbr import CNPJ
from pydantic import field_validator
from app.models.companies import StatusCompany
import re


def validate_cnpj(cnpj) -> str:
    """Normaliza e valida o CNPJ; validacao defensiva para nunca estourar 500."""
    if not isinstance(cnpj, str):
        raise ValueError("CNPJ inválido")

    cleaned = re.sub(r'[^\d]', '', cnpj)

    cnpj_validater = CNPJ()
    try:
        is_valid = cnpj_validater.validate(cleaned)
    except Exception:
        is_valid = False
    if not is_valid:
        raise ValueError("CNPJ inválido")

    return cnpj_validater.mask(cleaned)


def normalize_sector(value: str | None) -> str | None:
    """Remove espacos das pontas; vazio vira None; limita a 80 caracteres."""
    if value is None:
        return None
    cleaned = value.strip()
    if not cleaned:
        return None
    if len(cleaned) > 80:
        raise ValueError("Setor deve ter no máximo 80 caracteres")
    return cleaned


class CompanyBase(BaseModel):
    name: str = Field(min_length=3, max_length=100)
    cnpj: str
    sector: str | None = None
    status: StatusCompany = StatusCompany.PROSPECT
    is_active: bool = True

    @field_validator("cnpj")
    @classmethod
    def cnpj_validator(cls, cnpj):
        return validate_cnpj(cnpj)

    @field_validator("sector")
    @classmethod
    def sector_validator(cls, sector):
        return normalize_sector(sector)


class CompanyCreate(CompanyBase):
    pass


class CompanyUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=3, max_length=100)
    cnpj: str | None = Field(default=None, min_length=14, max_length=18)
    sector: str | None = None
    status: StatusCompany | None = None
    is_active: bool | None = None

    @field_validator("cnpj")
    @classmethod
    def cnpj_validator(cls, cnpj):

        if cnpj is None:
            return None
        return validate_cnpj(cnpj)

    @field_validator("sector")
    @classmethod
    def sector_validator(cls, sector):
        # None/vazio = limpar o setor; o service distingue "ausente" (exclude_unset) de None.
        return normalize_sector(sector)


class CompanyResponse(BaseModel):
    id: int
    name: str
    cnpj: str
    sector: str | None = None
    status: StatusCompany
    is_active: bool
    created_at: datetime
    updated_at: datetime | None

    model_config = ConfigDict(from_attributes=True)

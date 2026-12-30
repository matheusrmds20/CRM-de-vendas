from sqlalchemy import Column, Integer, String, ForeignKey, Boolean, DateTime, Float, Enum
from sqlalchemy.orm import relationship
from app.db.base import Base
from sqlalchemy.sql import func
from enum import Enum as PyEnum


class StatusCompany(str, PyEnum):
    """Status comercial da empresa (independente de is_active, que e o soft delete).

    Valores em ingles, como em StatusLeads.
    """
    PROSPECT = "prospect"        # Prospecção
    ACTIVE = "active"            # Cliente ativo
    NEGOTIATION = "negotiation"  # Em negociação
    INACTIVE = "inactive"        # Inativo
    CHURNED = "churned"          # Encerrado


class CompanyDB(Base):
    __tablename__ = "companies"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, nullable=False)
    cnpj = Column(String, unique=True, nullable=False, index=True)
    sector = Column(String, nullable=True)
    status = Column(Enum(StatusCompany), default=StatusCompany.PROSPECT, nullable=False)
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())

    leads = relationship("LeadsDB", back_populates="company")

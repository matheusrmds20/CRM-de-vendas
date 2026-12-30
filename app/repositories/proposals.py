from datetime import datetime
from decimal import Decimal

from sqlalchemy.orm import Session, joinedload
from sqlalchemy.exc import IntegrityError

from app.models.leads import LeadsDB
from app.models.proposals import ProposalDB, StatusProposal

class ProposalRepository:
    def __init__(self, db: Session):
        self.db = db

    def get_proposal_by_id(self, proposal_id: int):
        return self.db.query(ProposalDB).filter(
            ProposalDB.id == proposal_id,
    ).first()

    def get_proposal_by_lead_id(self, lead_id: int):
        return self.db.query(ProposalDB).filter(
            ProposalDB.lead_id == lead_id,
    ).order_by(ProposalDB.id).all()

    def _filtered_query(
        self,
        user_id: int | None = None,
        status: StatusProposal | None = None,
        lead_id: int | None = None,
        date_field: str = "created_at",
        date_from: datetime | None = None,
        date_to: datetime | None = None,
    ):
        """Query base com filtros.

        user_id: restringe as propostas de leads pertencentes a esse usuario
                 (None = admin/manager, sem restricao de carteira).
        date_field: "created_at" ou "sent_at" para from/to.
        """
        query = self.db.query(ProposalDB)
        if user_id is not None:
            query = query.join(LeadsDB, LeadsDB.id == ProposalDB.lead_id).filter(
                LeadsDB.user_id == user_id
            )
        if status is not None:
            query = query.filter(ProposalDB.status == status)
        if lead_id is not None:
            query = query.filter(ProposalDB.lead_id == lead_id)
        column = ProposalDB.sent_at if date_field == "sent_at" else ProposalDB.created_at
        if date_from is not None:
            query = query.filter(column >= date_from)
        if date_to is not None:
            query = query.filter(column <= date_to)
        return query

    def get_proposals(
        self,
        user_id: int | None = None,
        status: StatusProposal | None = None,
        lead_id: int | None = None,
        date_field: str = "created_at",
        date_from: datetime | None = None,
        date_to: datetime | None = None,
        limit: int | None = None,
        offset: int | None = None,
    ):
        query = self._filtered_query(
            user_id=user_id,
            status=status,
            lead_id=lead_id,
            date_field=date_field,
            date_from=date_from,
            date_to=date_to,
        ).options(joinedload(ProposalDB.lead))
        # Ordena por data de criacao desc para os KPIs (mais recentes primeiro).
        query = query.order_by(ProposalDB.created_at.desc(), ProposalDB.id.desc())
        if offset is not None:
            query = query.offset(offset)
        if limit is not None:
            query = query.limit(limit)
        return query.all()

    def get_summary(
        self,
        user_id: int | None = None,
        date_field: str = "created_at",
        date_from: datetime | None = None,
        date_to: datetime | None = None,
    ) -> dict:
        """Agrega propostas em uma unica query.

        pending_count: numero de propostas pendentes
        pending_leads: leads distintos com proposta pendente
        pending_value: soma do valor das propostas pendentes
        accepted_value: soma do valor das propostas aceitas
        """
        query = self._filtered_query(
            user_id=user_id,
            date_field=date_field,
            date_from=date_from,
            date_to=date_to,
        ).with_entities(ProposalDB.status, ProposalDB.value, ProposalDB.lead_id, ProposalDB.id)

        pending_ids: set[int] = set()
        pending_leads: set[int] = set()
        pending_value = Decimal("0")
        accepted_value = Decimal("0")

        for proposal_status, value, proposal_lead_id, proposal_id in query.all():
            if proposal_status == StatusProposal.PENDING:
                pending_ids.add(proposal_id)
                pending_leads.add(proposal_lead_id)
                pending_value += Decimal(str(value))
            elif proposal_status == StatusProposal.ACCEPTED:
                accepted_value += Decimal(str(value))

        return {
            "pending_count": len(pending_ids),
            "pending_leads": len(pending_leads),
            "pending_value": float(pending_value.quantize(Decimal("0.01"))),
            "accepted_value": float(accepted_value.quantize(Decimal("0.01"))),
        }
    
    def create_proposal(self, user_id: int, data):
        proposal = ProposalDB(
            lead_id=data.lead_id,
            user_id=user_id,
            status=data.status,
            value=data.value,
            sent_at=data.sent_at,
        )
        try:
            self.db.add(proposal)
            self.db.commit()
            self.db.refresh(proposal)
            return proposal
        except IntegrityError as e:
            self.db.rollback()
            raise e

    def update_proposal(self, proposal):
        try:
            self.db.add(proposal)
            self.db.commit()
            self.db.refresh(proposal)
            return proposal
        except IntegrityError as e:
            self.db.rollback()
            raise e

    def delete_proposal(self, proposal):
        try:
            self.db.delete(proposal)
            self.db.commit()
            return proposal
        except IntegrityError as e:
            self.db.rollback()
            raise e
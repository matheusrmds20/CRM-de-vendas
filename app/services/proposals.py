from sqlalchemy.orm import Session

from app.api.exceps import BadRequestError, ItemAlreadyExistsError, ItemNotFoundError, NoPermissionError
from app.repositories.leads import LeadsRepository
from app.repositories.proposals import ProposalRepository
from app.schemas.proposals import ProposalCreate, ProposalUpdate
from app.utils.permissions import can_edit_lead, can_view_all_leads

class ProposalService:
    def __init__(self, db: Session):
        self.repository = ProposalRepository(db)
        self.leads_repository = LeadsRepository(db)

    def create_proposal(self, user, data: ProposalCreate):
        if data.status == "":
            raise BadRequestError("Nenhum tipo de proposal foi selecionado")

        lead = self.leads_repository.get_lead_by_id(data.lead_id)
        if not lead:
            raise ItemNotFoundError("Lead nao encontrado")

        if not can_edit_lead(user, lead.user_id):
            raise NoPermissionError("Voce nao tem permissao para executar essa acao")

        return self.repository.create_proposal(user.id, data)

    def get_proposal_by_lead_id(self, user, lead_id: int):

        lead = self.leads_repository.get_lead_by_id(lead_id)
        if not lead:
            raise ItemNotFoundError("Lead nao encontrado")

        if not can_edit_lead(user, lead.user_id):
            raise NoPermissionError("Voce nao tem permissao para executar essa acao")

        return self.repository.get_proposal_by_lead_id(lead_id)

    def _scope_user_id(self, user) -> int | None:
        """None = ve todos (admin/manager); sales so ve propostas de leads proprios."""
        return None if can_view_all_leads(user) else user.id

    def _ensure_lead_access(self, user, lead_id: int):
        lead = self.leads_repository.get_lead_by_id(lead_id)
        if not lead:
            raise ItemNotFoundError("Lead nao encontrado")
        if not can_edit_lead(user, lead.user_id):
            raise NoPermissionError("Voce nao tem permissao para executar essa acao")
        return lead

    def get_proposals(
        self,
        user,
        status=None,
        lead_id: int | None = None,
        date_field: str = "created_at",
        date_from=None,
        date_to=None,
        limit: int | None = None,
        offset: int | None = None,
    ):
        if date_field not in ("created_at", "sent_at"):
            raise BadRequestError("date_field invalido (use created_at ou sent_at)")
        if date_from is not None and date_to is not None and date_from > date_to:
            raise BadRequestError("from deve ser anterior a to")

        if lead_id is not None:
            # Lead alheio com sales -> 403 (mesma regra de /lead_id/{id}, nao lista vazia).
            self._ensure_lead_access(user, lead_id)

        return self.repository.get_proposals(
            user_id=self._scope_user_id(user),
            status=status,
            lead_id=lead_id,
            date_field=date_field,
            date_from=date_from,
            date_to=date_to,
            limit=limit,
            offset=offset,
        )

    def get_summary(self, user, date_field: str = "created_at", date_from=None, date_to=None):
        if date_field not in ("created_at", "sent_at"):
            raise BadRequestError("date_field invalido (use created_at ou sent_at)")
        if date_from is not None and date_to is not None and date_from > date_to:
            raise BadRequestError("from deve ser anterior a to")
        return self.repository.get_summary(
            user_id=self._scope_user_id(user),
            date_field=date_field,
            date_from=date_from,
            date_to=date_to,
        )

    def _ensure_proposal_access(self, user, proposal):
        """Permissao das propostas segue o LEAD (carteira), nao quem criou a proposta."""
        lead = self.leads_repository.get_lead_by_id(proposal.lead_id)
        owner_id = lead.user_id if lead else proposal.user_id
        if not can_edit_lead(user, owner_id):
            raise NoPermissionError("Voce nao tem permissao para executar essa acao")

    def update_proposal(self, proposal_id: int, user, data: ProposalUpdate):
        proposal = self.repository.get_proposal_by_id(proposal_id)

        if not proposal:
            raise ItemNotFoundError("Nenhum proposal encontrado")

        self._ensure_proposal_access(user, proposal)

        for field, value in data.model_dump(exclude_unset=True).items():
            setattr(proposal, field, value)

        return self.repository.update_proposal(proposal)

    def delete_proposal(self, proposal_id: int, user):
        proposal = self.repository.get_proposal_by_id(proposal_id)
        if not proposal:
            raise ItemNotFoundError("Nenhum proposal encontrado")

        self._ensure_proposal_access(user, proposal)

        return self.repository.delete_proposal(proposal)
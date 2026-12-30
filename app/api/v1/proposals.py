from datetime import datetime, timezone

from fastapi import APIRouter, Depends, Query
from app.models.proposals import StatusProposal
from app.services.proposals import ProposalService
from app.schemas.proposals import ProposalCreate, ProposalResponse, ProposalSummary, ProposalUpdate
from app.api.deps import get_current_user
from app.models.users import UserDB
from app.api.deps import get_db
from sqlalchemy.orm import Session

router_proposals = APIRouter(prefix="/proposals", tags=["proposals"])

def get_proposals_service(db: Session = Depends(get_db)):
    return ProposalService(db)

@router_proposals.post(
    "/create",
    response_model=ProposalResponse,
    summary="Cria uma nova proposta",
    description="Cria uma proposta associada ao usuário autenticado.",
)
def create_proposal(
    data: ProposalCreate,
    service: ProposalService = Depends(get_proposals_service),
    current_user: UserDB = Depends(get_current_user),
):

    return service.create_proposal(current_user, data)

def _as_utc(value: datetime | None) -> datetime | None:
    """Normaliza datas naive (ex.: "2026-01-01T00:00:00") para UTC."""
    if value is not None and value.tzinfo is None:
        return value.replace(tzinfo=timezone.utc)
    return value


@router_proposals.get(
    "",
    response_model=list[ProposalResponse],
    summary="Lista propostas",
    description=(
        "Lista propostas com filtros opcionais. Admin/manager veem todas; "
        "sales veem apenas propostas de leads proprios."
    ),
)
def get_proposals(
    proposal_status: StatusProposal | None = Query(default=None, alias="status"),
    lead_id: int | None = Query(default=None),
    date_from: datetime | None = Query(default=None, alias="from"),
    date_to: datetime | None = Query(default=None, alias="to"),
    date_field: str = Query(default="created_at", pattern="^(created_at|sent_at)$"),
    limit: int | None = Query(default=None, ge=1, le=500),
    offset: int | None = Query(default=None, ge=0),
    service: ProposalService = Depends(get_proposals_service),
    current_user: UserDB = Depends(get_current_user),
):
    return service.get_proposals(
        current_user,
        status=proposal_status,
        lead_id=lead_id,
        date_field=date_field,
        date_from=_as_utc(date_from),
        date_to=_as_utc(date_to),
        limit=limit,
        offset=offset,
    )


@router_proposals.get(
    "/summary",
    response_model=ProposalSummary,
    summary="Resumo de propostas (KPIs)",
    description=(
        "Agrega propostas em uma unica chamada: pendentes (contagem, leads distintos, valor) "
        "e valor aceito. Filtros de periodo por created_at (padrao) ou sent_at."
    ),
)
def get_proposals_summary(
    date_from: datetime | None = Query(default=None, alias="from"),
    date_to: datetime | None = Query(default=None, alias="to"),
    date_field: str = Query(default="created_at", pattern="^(created_at|sent_at)$"),
    service: ProposalService = Depends(get_proposals_service),
    current_user: UserDB = Depends(get_current_user),
):
    return service.get_summary(
        current_user,
        date_field=date_field,
        date_from=_as_utc(date_from),
        date_to=_as_utc(date_to),
    )


@router_proposals.get(
    "/lead_id/{lead_id}",
    response_model=list[ProposalResponse],
    summary="Lista propostas por lead",
    description="Retorna as propostas de um lead específico.",
)
def get_proposal_by_lead_id(
    lead_id: int,
    service: ProposalService = Depends(get_proposals_service),
    current_user: UserDB = Depends(get_current_user),
):

    return service.get_proposal_by_lead_id(current_user, lead_id)        

@router_proposals.patch(
    "/update/{proposal_id}",
    response_model=ProposalResponse,
    summary="Atualiza uma proposta",
    description="Atualiza os dados da proposta do usuário autenticado.",
)
def update_proposal(
    proposal_id: int,
    data: ProposalUpdate,
    service: ProposalService = Depends(get_proposals_service),
    current_user: UserDB = Depends(get_current_user),
):

    return service.update_proposal(proposal_id, current_user, data)

@router_proposals.delete(
    "/delete/{proposal_id}",
    response_model=ProposalResponse,
    summary="Remove uma proposta",
    description="Remove a proposta do usuário autenticado pelo ID.",
)
def delete_proposal(
    proposal_id: int,
    service: ProposalService = Depends(get_proposals_service),
    current_user: UserDB = Depends(get_current_user),
):

    return service.delete_proposal(proposal_id, current_user)

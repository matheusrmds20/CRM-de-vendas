from sqlalchemy.orm import Session
from app.models.companies import CompanyDB
from sqlalchemy import func
from sqlalchemy.exc import IntegrityError


class CompanyRepository:
    def __init__(self, db: Session):
        self.db = db
        
        
    def get_company_by_id(self, company_id: int):
        return self.db.query(CompanyDB).filter(CompanyDB.id == company_id).first()

    def get_company_by_cnpj(self, cnpj: str):
        return self.db.query(CompanyDB).filter(CompanyDB.cnpj == cnpj).first()

    def get_all_companies(
        self,
        status: str = "active",
        sector: str | None = None,
        company_status=None,
    ):
        """Lista empresas.

        - status: "active" (default), "inactive" ou "all" -> filtra por is_active.
        - sector: filtra por setor (comparacao case-insensitive).
        - company_status: StatusCompany -> filtra pelo status comercial.
        """
        query = self.db.query(CompanyDB)
        if status == "active":
            query = query.filter(CompanyDB.is_active.is_(True))
        elif status == "inactive":
            query = query.filter(CompanyDB.is_active.is_(False))
        elif status != "all":
            raise ValueError(f"status invalido: {status}")
        if sector:
            query = query.filter(func.lower(CompanyDB.sector) == sector.strip().lower())
        if company_status is not None:
            query = query.filter(CompanyDB.status == company_status)
        return query.order_by(CompanyDB.id).all()


    def list_sectors(self) -> list[str]:
        """Setores distintos ja cadastrados (ordenados) para os filtros da tela."""
        rows = (
            self.db.query(CompanyDB.sector)
            .filter(CompanyDB.sector.isnot(None), CompanyDB.sector != "")
            .distinct()
            .all()
        )
        return sorted({row[0] for row in rows})


    def create_company(self, data):

        company = CompanyDB(
            name=data.name,
            cnpj=data.cnpj,
            sector=data.sector,
            status=data.status,
            is_active=data.is_active,
        )
        try:
            self.db.add(company)
            self.db.commit()
            self.db.refresh(company)
            return company
        except IntegrityError as e:
            self.db.rollback()
            raise e
        
    def update_company(self, company):
        try:
            self.db.add(company)
            self.db.commit()
            self.db.refresh(company)
            return company
        except IntegrityError as e:
            self.db.rollback()
            raise e

    def delete_company(self, company):
        try:
            self.db.delete(company)
            self.db.commit()
            return company
        except IntegrityError as e:
            self.db.rollback()
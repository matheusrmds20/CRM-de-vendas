from app.models.activities import ActivityDB
from app.models.leads import LeadsDB
from sqlalchemy.orm import Session
from sqlalchemy.exc import IntegrityError


class ActivityRepository:
    def __init__(self, db: Session):
        self.db = db

    def get_activity_by_id(self, activity_id: int):
        return self.db.query(ActivityDB).filter(
            ActivityDB.id == activity_id,
        ).first()

    def get_activity_by_lead_id(self, lead_id: int):
        return self.db.query(ActivityDB).filter(
            ActivityDB.lead_id == lead_id,
        ).all()
    
    def get_activities_by_company(self, company_id: int, limit: int | None = None, user_id: int | None = None):
        """Atividades dos leads ativos de uma empresa, mais recentes primeiro.

        Se user_id informado, considera apenas leads da carteira desse usuario.
        Limit aplicado apos a ordenacao.
        """
        from sqlalchemy import func

        query = (
            self.db.query(ActivityDB)
            .join(LeadsDB, LeadsDB.id == ActivityDB.lead_id)
            .filter(
                LeadsDB.company_id == company_id,
                LeadsDB.is_active.is_(True),
            )
        )
        if user_id is not None:
            query = query.filter(LeadsDB.user_id == user_id)
        query = query.order_by(
            func.coalesce(ActivityDB.done_at, ActivityDB.created_at).desc(),
            ActivityDB.id.desc(),
        )
        if limit is not None:
            query = query.limit(limit)
        return query.all()

    def create_activity(self, user_id: int, data):
        activity = ActivityDB(
            lead_id=data.lead_id,
            user_id=user_id,
            description=data.description,
            activity_type=data.activity_type,
            done_at=data.done_at,
        )
        try:
            self.db.add(activity)
            self.db.commit()
            self.db.refresh(activity)
            return activity
        except IntegrityError as e:
            self.db.rollback()
            raise e

    def update_activity(self, activity):
        try:
            self.db.add(activity)
            self.db.commit()
            self.db.refresh(activity)
            return activity
        except IntegrityError as e:
            self.db.rollback()
            raise e

    def delete_activity(self, activity):
        try:
            self.db.delete(activity)
            self.db.commit()
            return activity
        except IntegrityError as e:
            self.db.rollback()
            raise e

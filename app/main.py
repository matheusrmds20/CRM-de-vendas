from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from slowapi import _rate_limit_exceeded_handler
from slowapi.errors import RateLimitExceeded
from sqlalchemy.exc import IntegrityError
from starlette.exceptions import HTTPException as StarletteHTTPException
from starlette.middleware.base import BaseHTTPMiddleware

from app.api.exceps import (
    BadRequestError,
    DatabaseIntegrityError,
    ItemAlreadyExistsError,
    ItemNotFoundError,
    LoginError,
    NoPermissionError,
)
from app.api.router import router
from app.core.config import get_settings
from app.core.rate_limit import limiter

settings = get_settings()

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PATCH", "DELETE"],
    allow_headers=["Authorization", "Content-Type"],
)

app.state.limiter = limiter

app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)

class SecurityMiddleware(BaseHTTPMiddleware):
    async def dispatch(self, request: Request, call_next):
        response = await call_next(request)

        response.headers["X-Frame-Options"] = "DENY"
        response.headers["X-XSS-Protection"] = "1; mode=block"
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["Referrer-Policy"] = "no-referrer"

        return response

app.add_middleware(SecurityMiddleware)

app.include_router(router, prefix="/api/v1")

@app.get("/")
def read_root():
    return {"Hello": "World"}

@app.exception_handler(ItemNotFoundError)
def item_not_found_handler(request: Request, exc: ItemNotFoundError):
    return JSONResponse(
        status_code=404,
        content={"detail": str(exc)},
    )

@app.exception_handler(NoPermissionError)
def no_permission_handler(request: Request, exc: NoPermissionError):
    return JSONResponse(
        status_code=403,
        content={"detail": str(exc) or "Voce nao tem permissao para executar essa acao"},
    )

@app.exception_handler(ItemAlreadyExistsError)
def item_already_exists_handler(request: Request, exc: ItemAlreadyExistsError):
    # A mensagem da excecao e o texto que o front exibe (ex.: "Lead ja existe",
    # "Company já existe", "Usuario ja existe"); cai no texto generico so se vazia.
    return JSONResponse(
        status_code=409,
        content={"detail": str(exc) or "Item ja existente"},
    )

@app.exception_handler(DatabaseIntegrityError)
def database_integrity_handler(request: Request, exc: DatabaseIntegrityError):
    return JSONResponse(
        status_code=400,
        content={"detail": str(exc) or "Nao foi possivel criar ou atualizar o item por conflito de integridade"},
    )

@app.exception_handler(LoginError)
def login_error_handler(request: Request, exc: LoginError):
    return JSONResponse(
        status_code=401,
        content={"detail": str(exc) or "Usuário ou senha incorreto"},
    )

@app.exception_handler(BadRequestError)
def bad_request_error_handler(request: Request, exc: BadRequestError):
    return JSONResponse(
        status_code=400,
        content={"detail": str(exc)},
    )

@app.exception_handler(IntegrityError)
def sql_integrity_error_handler(request: Request, exc: IntegrityError):
    return JSONResponse(
        status_code=400,
        content={"detail": "Empresa informada nao existe ou conflito de integridade"},
    )


def _validation_message(errors: list) -> str:
    """Mensagem unica (string) a partir da lista de erros do Pydantic/FastAPI."""
    for error in errors:
        msg = error.get("msg")
        if isinstance(msg, str) and msg:
            # Pydantic prefixa "Value error, <texto>" em validadores customizados.
            return msg.removeprefix("Value error, ")
    return "Dados invalidos"


@app.exception_handler(RequestValidationError)
def request_validation_handler(request: Request, exc: RequestValidationError):
    """422 padronizado no mesmo corpo dos demais erros: {"detail": "..."}.

    O front (`services/apiError.ts`) le `detail` string ou `detail[0].msg`;
    devolver sempre string manteria a compatibilidade e simplifica o consumo.
    A lista completa de erros do Pydantic vai em `errors` (opcional para o cliente).
    """
    errors = exc.errors()
    return JSONResponse(
        status_code=422,
        content={
            "detail": _validation_message(errors),
            "errors": [
                {
                    "loc": list(err.get("loc", [])),
                    "msg": err.get("msg"),
                    "type": err.get("type"),
                }
                for err in errors
            ],
        },
    )


@app.exception_handler(StarletteHTTPException)
def http_exception_handler(request: Request, exc: StarletteHTTPException):
    """HTTPException (401 do OAuth2, 405 etc.) com o mesmo corpo {"detail": "..."}."""
    detail = exc.detail if isinstance(exc.detail, str) else str(exc.detail)
    return JSONResponse(
        status_code=exc.status_code,
        content={"detail": detail},
        headers=getattr(exc, "headers", None),
    )

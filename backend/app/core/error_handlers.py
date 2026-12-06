from app.core.exceptions import ModelVaultError
from app.core.logging import logger
from fastapi import HTTPException, Request
from fastapi.encoders import jsonable_encoder
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse


async def modelvault_exception_handler(request: Request, exc: ModelVaultError):
    logger.warning(f"ModelVault error on {request.method} {request.url.path}: {exc.message}")
    return JSONResponse(
        status_code=exc.status_code,
        content={
            "error": {
                "code": exc.code,
                "message": exc.message
            }
        }
    )


async def http_exception_handler(request: Request, exc: HTTPException):
    return JSONResponse(
        status_code=exc.status_code,
        content={
            "error": {
                "code": "HTTP_ERROR",
                "message": exc.detail
            }
        }
    )


async def validation_exception_handler(request: Request, exc: RequestValidationError):
    serialized_errors = jsonable_encoder(exc.errors(), custom_encoder={Exception: str})
    logger.warning(f"Validation error on {request.method} {request.url.path}: {serialized_errors}")
    return JSONResponse(
        status_code=422,
        content={
            "error": {
                "code": "VALIDATION_ERROR",
                "message": "Invalid request parameters",
                "details": serialized_errors
            }
        }
    )


async def unhandled_exception_handler(request: Request, exc: Exception):
    # Log full error internally for investigation without leaking traceback to caller
    logger.error(f"Unhandled server exception on {request.method} {request.url.path}: {exc}", exc_info=True)
    return JSONResponse(
        status_code=500,
        content={
            "error": {
                "code": "INTERNAL_SERVER_ERROR",
                "message": "An internal server error occurred. Please contact the security operator."
            }
        }
    )

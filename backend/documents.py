
import logging

from fastapi import (
    APIRouter,
    File,
    UploadFile,
    HTTPException,
)

from pydantic import BaseModel, Field

from rag.config import (
    MAX_FILE_SIZE_BYTES,
    MAX_FILE_SIZE_MB,
    MAX_QUERY_CHARACTERS,
    DEFAULT_TOP_K,
    MAX_TOP_K,
    DEFAULT_MIN_SIMILARITY,
)

from rag.document_manager import (
    get_document_manager
)


router = APIRouter(
    prefix="/api/documents",
    tags=["Document Intelligence"]
)

logger = logging.getLogger(__name__)



class DocumentSearchRequest(BaseModel):

    query: str = Field(
        min_length=1,
        max_length=MAX_QUERY_CHARACTERS
    )

    top_k: int = Field(
        default=DEFAULT_TOP_K,
        ge=1,
        le=MAX_TOP_K,
        strict=True
    )

    document_id: str | None = Field(
        default=None,
        pattern=r"^[a-f0-9]{64}$"
    )

    min_similarity: float = Field(
        default=DEFAULT_MIN_SIMILARITY,
        ge=-1,
        le=1,
        allow_inf_nan=False
    )



def handle_document_error(error):

    if isinstance(error, KeyError):

        raise HTTPException(
            status_code=404,
            detail="Document not found."
        ) from error

    if isinstance(error, (ValueError, TypeError)):

        raise HTTPException(
            status_code=400,
            detail=str(error)
        ) from error

    logger.error(
        "Document operation failed: %s",
        type(error).__name__
    )

    raise HTTPException(
        status_code=503,
        detail=(
            "Document intelligence service "
            "temporarily unavailable."
        )
    ) from error



@router.post("/upload")
def upload_document(
    file: UploadFile = File(...)
):

    try:

        filename = file.filename or ""

        content = file.file.read(
            MAX_FILE_SIZE_BYTES + 1
        )

        if len(content) > MAX_FILE_SIZE_BYTES:

            raise HTTPException(
                status_code=413,
                detail=(
                    f"PDF exceeds the "
                    f"{MAX_FILE_SIZE_MB} MB limit."
                )
            )

        manager = get_document_manager()

        return manager.upload_document(
            filename=filename,
            content=content
        )

    except HTTPException:

        raise

    except Exception as error:

        handle_document_error(error)

    finally:

        file.file.close()



@router.get("")
def list_documents():

    try:

        manager = get_document_manager()

        documents = manager.list_documents()

        return {
            "document_count": len(documents),
            "documents": documents
        }

    except Exception as error:

        handle_document_error(error)



@router.get("/stats")
def document_statistics():

    try:

        manager = get_document_manager()

        return manager.get_statistics()

    except Exception as error:

        handle_document_error(error)



@router.post("/search")
def search_documents(
    request: DocumentSearchRequest
):

    try:

        manager = get_document_manager()

        return manager.search_documents(
            query=request.query,
            top_k=request.top_k,
            document_id=request.document_id,
            min_similarity=request.min_similarity
        )

    except Exception as error:

        handle_document_error(error)



@router.get("/{document_id}")
def get_document(document_id: str):

    try:

        manager = get_document_manager()

        return manager.get_document(
            document_id
        )

    except Exception as error:

        handle_document_error(error)



@router.get("/{document_id}/chunks")
def get_document_chunks(document_id: str):

    try:

        manager = get_document_manager()

        return manager.get_document_chunks(
            document_id
        )

    except Exception as error:

        handle_document_error(error)



@router.delete("/{document_id}")
def delete_document(document_id: str):

    try:

        manager = get_document_manager()

        return manager.delete_document(
            document_id
        )

    except Exception as error:

        handle_document_error(error)


import logging

from functools import lru_cache
from threading import RLock
from uuid import UUID, uuid4

from fastapi import APIRouter, HTTPException

from pydantic import BaseModel, Field


router = APIRouter()

logger = logging.getLogger(__name__)

agent_lock = RLock()



class ChatRequest(BaseModel):

    question: str = Field(
        min_length=1,
        max_length=16000
    )

    session_id: UUID | None = None


class ChatResetRequest(BaseModel):

    session_id: UUID



class ToolExecution(BaseModel):

    tool_name: str

    tool_call_id: str

    status: str



class DocumentSource(BaseModel):

    source_id: str

    document_id: str

    filename: str

    title: str

    page_number: int = Field(
        ge=1
    )

    similarity_score: float = Field(
        ge=-1,
        le=1,
        allow_inf_nan=False
    )

    text: str

    citation: str

    cited: bool = False



class ChatResponse(BaseModel):

    answer: str

    session_id: str

    tools_used: list[ToolExecution] = Field(
        default_factory=list
    )

    sources: list[DocumentSource] = Field(
        default_factory=list
    )


class ChatResetResponse(BaseModel):

    status: str

    session_id: str



@lru_cache(maxsize=1)
def get_agent():

    from agent.financial_agent import (
        create_financial_agent
    )

    return create_financial_agent()



@router.post(
    "/api/chat",
    response_model=ChatResponse
)
def chat(request: ChatRequest):

    if not request.question.strip():

        raise HTTPException(
            status_code=422,
            detail="Question cannot be empty."
        )

    session_id = (
        str(request.session_id)
        if request.session_id
        else str(uuid4())
    )

    try:

        from agent.financial_agent import (
            ask_agent,
            extract_tool_trace,
            get_current_turn,
        )

        from agent.source_tracking import (
            extract_document_sources,
            validate_answer_citations,
            prepare_response_sources,
        )

        with agent_lock:

            answer, messages = ask_agent(
                get_agent(),
                request.question,
                session_id=session_id
            )

            current_turn = get_current_turn(
                messages
            )

            tool_trace = extract_tool_trace(
                current_turn
            )

            retrieved_sources = (
                extract_document_sources(
                    current_turn
                )
            )

            answer = validate_answer_citations(
                answer,
                retrieved_sources
            )

            response_sources = (
                prepare_response_sources(
                    answer,
                    retrieved_sources
                )
            )

        return ChatResponse(
            answer=answer,
            session_id=session_id,
            tools_used=[
                ToolExecution(**entry)
                for entry in tool_trace
            ],
            sources=[
                DocumentSource(**source)
                for source in response_sources
            ]
        )

    except Exception as error:

        logger.error(
            "NEXUS chat failed: %s",
            type(error).__name__
        )

        raise HTTPException(
            status_code=503,
            detail="AI assistant temporarily unavailable."
        ) from error



@router.post(
    "/api/chat/reset",
    response_model=ChatResetResponse
)
def reset_chat(request: ChatResetRequest):

    try:

        from agent.financial_agent import (
            reset_agent_session
        )

        session_id = str(
            request.session_id
        )

        with agent_lock:

            reset_agent_session(
                get_agent(),
                session_id
            )

        return ChatResetResponse(
            status="success",
            session_id=session_id
        )

    except Exception as error:

        logger.error(
            "NEXUS session reset failed: %s",
            type(error).__name__
        )

        raise HTTPException(
            status_code=503,
            detail="Unable to reset conversation."
        ) from error

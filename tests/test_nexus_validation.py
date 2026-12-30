
import importlib
from uuid import UUID, uuid4
from unittest.mock import Mock

import pytest

from fastapi.testclient import TestClient

from langchain_core.messages import (
    AIMessage,
    HumanMessage,
    SystemMessage,
    ToolMessage,
)



api_module = importlib.import_module("backend.app")

chat_module = importlib.import_module("backend.chat")

agent_module = importlib.import_module(
    "agent.financial_agent"
)



@pytest.fixture
def client():

    with TestClient(api_module.app) as client:
        yield client


@pytest.fixture
def mocked_agent(monkeypatch):

    fake_agent = object()

    mock_ask = Mock(
        return_value=(
            "Mocked NEXUS response.",
            [
                HumanMessage(
                    content="Analyze portfolio."
                ),
                AIMessage(
                    content="Mocked NEXUS response."
                ),
            ],
        )
    )

    mock_reset = Mock()

    monkeypatch.setattr(
        chat_module,
        "get_agent",
        lambda: fake_agent
    )

    monkeypatch.setattr(
        agent_module,
        "ask_agent",
        mock_ask
    )

    monkeypatch.setattr(
        agent_module,
        "reset_agent_session",
        mock_reset
    )

    return fake_agent, mock_ask, mock_reset


@pytest.fixture
def local_agent(monkeypatch):

    """
    Real LangGraph workflow and checkpoints,
    with a deterministic simulated language model.

    No Gemini requests are made.
    """

    monkeypatch.setenv(
        "GOOGLE_API_KEY",
        "test-key-not-for-external-use"
    )

    fake_model = Mock()

    fake_model.bind_tools.return_value = fake_model

    def generate_response(messages):

        human_messages: list[str] = [
            str(agent_module.extract_answer(message.content))
            for message in messages
            if isinstance(message, HumanMessage)
        ]

        return AIMessage(
            content=" | ".join(human_messages)
        )

    fake_model.invoke.side_effect = generate_response

    monkeypatch.setattr(
        agent_module,
        "ChatGoogleGenerativeAI",
        Mock(return_value=fake_model)
    )

    agent = agent_module.create_financial_agent()

    return agent, fake_model



def test_chat_creates_session(client, mocked_agent):

    response = client.post(
        "/api/chat",
        json={"question": "Analyze portfolio."}
    )

    assert response.status_code == 200

    data = response.json()

    assert data["answer"] == "Mocked NEXUS response."

    assert str(UUID(data["session_id"])) == data["session_id"]

    assert isinstance(data["tools_used"], list)


def test_chat_accepts_existing_session(
    client, mocked_agent
):

    fake_agent, mock_ask, _ = mocked_agent

    session_id = str(uuid4())

    question = "Continue portfolio analysis."

    response = client.post(
        "/api/chat",
        json={
            "question": question,
            "session_id": session_id,
        }
    )

    assert response.status_code == 200

    assert response.json()["session_id"] == session_id

    mock_ask.assert_called_once_with(
        fake_agent,
        question,
        session_id=session_id
    )


def test_new_sessions_have_unique_ids(
    client, mocked_agent
):

    first = client.post(
        "/api/chat",
        json={"question": "First conversation."}
    )

    second = client.post(
        "/api/chat",
        json={"question": "Second conversation."}
    )

    assert first.status_code == 200
    assert second.status_code == 200

    assert (
        first.json()["session_id"]
        != second.json()["session_id"]
    )


def test_null_session_creates_new_session(
    client, mocked_agent
):

    response = client.post(
        "/api/chat",
        json={
            "question": "Start conversation.",
            "session_id": None,
        }
    )

    assert response.status_code == 200

    UUID(response.json()["session_id"])


def test_follow_up_preserves_session(
    client, mocked_agent
):

    first = client.post(
        "/api/chat",
        json={"question": "Optimize my portfolio."}
    )

    assert first.status_code == 200

    session_id = first.json()["session_id"]

    second = client.post(
        "/api/chat",
        json={
            "question": "Simulate the same portfolio.",
            "session_id": session_id,
        }
    )

    assert second.status_code == 200

    assert second.json()["session_id"] == session_id



@pytest.mark.parametrize(
    "payload",
    [
        {},
        {"question": ""},
        {"question": "   "},
        {"question": "\n\t"},
        {"question": None},
        {"question": "a" * 16001},
        {
            "question": "Analyze portfolio.",
            "session_id": "invalid-session",
        },
        {
            "question": "Analyze portfolio.",
            "session_id": "",
        },
    ]
)
def test_invalid_chat_payload(
    client, mocked_agent, payload
):

    _, mock_ask, _ = mocked_agent

    response = client.post(
        "/api/chat",
        json=payload
    )

    assert response.status_code == 422

    mock_ask.assert_not_called()


@pytest.mark.parametrize(
    "length",
    [1, 4000, 4001, 8000, 16000]
)
def test_valid_question_lengths(
    client, mocked_agent, length
):

    response = client.post(
        "/api/chat",
        json={"question": "a" * length}
    )

    assert response.status_code == 200



def test_successful_tool_execution(
    client, mocked_agent
):

    _, mock_ask, _ = mocked_agent

    mock_ask.return_value = (
        "Portfolio optimization completed.",
        [
            HumanMessage(
                content="Optimize portfolio."
            ),
            ToolMessage(
                content='{"sharpe_ratio": 0.9}',
                name="portfolio_optimization",
                tool_call_id="optimization-001",
                status="success"
            ),
            AIMessage(
                content="Portfolio optimization completed."
            ),
        ],
    )

    response = client.post(
        "/api/chat",
        json={"question": "Optimize portfolio."}
    )

    assert response.status_code == 200

    assert response.json()["tools_used"] == [
        {
            "tool_name": "portfolio_optimization",
            "tool_call_id": "optimization-001",
            "status": "success",
        }
    ]


def test_failed_tool_execution(
    client, mocked_agent
):

    _, mock_ask, _ = mocked_agent

    mock_ask.return_value = (
        "Unable to analyze the supplied portfolio.",
        [
            HumanMessage(
                content="Analyze invalid portfolio."
            ),
            ToolMessage(
                content="Invalid portfolio weights.",
                name="portfolio_risk_analysis",
                tool_call_id="risk-001",
                status="error"
            ),
            AIMessage(
                content="Unable to analyze the supplied portfolio."
            ),
        ],
    )

    response = client.post(
        "/api/chat",
        json={"question": "Analyze invalid portfolio."}
    )

    assert response.status_code == 200

    tools = response.json()["tools_used"]

    assert len(tools) == 1

    assert tools[0]["status"] == "error"

    assert tools[0]["tool_name"] == (
        "portfolio_risk_analysis"
    )


def test_multiple_tool_executions(
    client, mocked_agent
):

    _, mock_ask, _ = mocked_agent

    mock_ask.return_value = (
        "Analysis completed.",
        [
            HumanMessage(
                content="Optimize and simulate."
            ),
            ToolMessage(
                content="Optimization result",
                name="portfolio_optimization",
                tool_call_id="tool-001",
                status="success"
            ),
            ToolMessage(
                content="Simulation result",
                name="monte_carlo_simulation",
                tool_call_id="tool-002",
                status="success"
            ),
            AIMessage(
                content="Analysis completed."
            ),
        ],
    )

    response = client.post(
        "/api/chat",
        json={"question": "Optimize and simulate."}
    )

    assert response.status_code == 200

    tools = response.json()["tools_used"]

    assert len(tools) == 2

    assert tools[0]["tool_name"] == (
        "portfolio_optimization"
    )

    assert tools[1]["tool_name"] == (
        "monte_carlo_simulation"
    )


def test_no_tool_execution(
    client, mocked_agent
):

    response = client.post(
        "/api/chat",
        json={"question": "Hello NEXUS."}
    )

    assert response.status_code == 200

    assert response.json()["tools_used"] == []


def test_only_current_turn_tools_reported(
    client, mocked_agent
):

    _, mock_ask, _ = mocked_agent

    mock_ask.return_value = (
        "Simulation completed.",
        [
            HumanMessage(
                content="Optimize portfolio."
            ),
            ToolMessage(
                content="Old optimization result",
                name="portfolio_optimization",
                tool_call_id="old-tool",
                status="success"
            ),
            AIMessage(
                content="Optimization completed."
            ),
            HumanMessage(
                content="Simulate the same portfolio."
            ),
            ToolMessage(
                content="New simulation result",
                name="monte_carlo_simulation",
                tool_call_id="new-tool",
                status="success"
            ),
            AIMessage(
                content="Simulation completed."
            ),
        ],
    )

    response = client.post(
        "/api/chat",
        json={
            "question": "Simulate the same portfolio."
        }
    )

    assert response.status_code == 200

    tools = response.json()["tools_used"]

    assert len(tools) == 1

    assert tools[0]["tool_call_id"] == "new-tool"



def test_reset_conversation(
    client, mocked_agent
):

    fake_agent, _, mock_reset = mocked_agent

    session_id = str(uuid4())

    response = client.post(
        "/api/chat/reset",
        json={"session_id": session_id}
    )

    assert response.status_code == 200

    assert response.json() == {
        "status": "success",
        "session_id": session_id,
    }

    mock_reset.assert_called_once_with(
        fake_agent,
        session_id
    )


@pytest.mark.parametrize(
    "payload",
    [
        {},
        {"session_id": None},
        {"session_id": ""},
        {"session_id": "invalid-id"},
    ]
)
def test_invalid_reset_request(
    client, mocked_agent, payload
):

    _, _, mock_reset = mocked_agent

    response = client.post(
        "/api/chat/reset",
        json=payload
    )

    assert response.status_code == 422

    mock_reset.assert_not_called()


def test_reset_service_failure(
    client, mocked_agent
):

    _, _, mock_reset = mocked_agent

    mock_reset.side_effect = RuntimeError(
        "Simulated reset failure"
    )

    response = client.post(
        "/api/chat/reset",
        json={"session_id": str(uuid4())}
    )

    assert response.status_code == 503

    assert response.json()["detail"] == (
        "Unable to reset conversation."
    )



def test_chat_service_unavailable(
    client, mocked_agent
):

    _, mock_ask, _ = mocked_agent

    mock_ask.side_effect = RuntimeError(
        "Simulated service failure"
    )

    response = client.post(
        "/api/chat",
        json={"question": "Analyze portfolio."}
    )

    assert response.status_code == 503

    assert response.json()["detail"] == (
        "AI assistant temporarily unavailable."
    )


def test_error_does_not_expose_sensitive_details(
    client, mocked_agent
):

    _, mock_ask, _ = mocked_agent

    mock_ask.side_effect = RuntimeError(
        "Sensitive internal information"
    )

    response = client.post(
        "/api/chat",
        json={"question": "Analyze portfolio."}
    )

    assert response.status_code == 503

    assert (
        "Sensitive internal information"
        not in response.text
    )


def test_agent_initialization_failure(
    client, monkeypatch
):

    def failing_agent():

        raise RuntimeError(
            "Agent initialization failed"
        )

    monkeypatch.setattr(
        chat_module,
        "get_agent",
        failing_agent
    )

    response = client.post(
        "/api/chat",
        json={"question": "Analyze portfolio."}
    )

    assert response.status_code == 503



def test_langgraph_retains_conversation(
    local_agent
):

    agent, _ = local_agent

    session_id = str(uuid4())

    agent_module.ask_agent(
        agent,
        "Portfolio AAPL 60%, MSFT 40%.",
        session_id=session_id
    )

    answer, messages = agent_module.ask_agent(
        agent,
        "What was my previous allocation?",
        session_id=session_id
    )

    assert "AAPL 60%" in answer
    assert "MSFT 40%" in answer

    human_messages = [
        message
        for message in messages
        if isinstance(message, HumanMessage)
    ]

    assert len(human_messages) == 2


def test_langgraph_session_isolation(
    local_agent
):

    agent, _ = local_agent

    first_session = str(uuid4())
    second_session = str(uuid4())

    agent_module.ask_agent(
        agent,
        "Private portfolio AAPL 100%.",
        session_id=first_session
    )

    answer, _ = agent_module.ask_agent(
        agent,
        "What is my portfolio?",
        session_id=second_session
    )

    assert "AAPL 100%" not in answer


def test_langgraph_reset_removes_memory(
    local_agent
):

    agent, _ = local_agent

    session_id = str(uuid4())

    agent_module.ask_agent(
        agent,
        "Portfolio GLD 100%.",
        session_id=session_id
    )

    agent_module.reset_agent_session(
        agent,
        session_id
    )

    answer, messages = agent_module.ask_agent(
        agent,
        "What is my portfolio?",
        session_id=session_id
    )

    assert "GLD 100%" not in answer

    human_messages = [
        message
        for message in messages
        if isinstance(message, HumanMessage)
    ]

    assert len(human_messages) == 1


def test_reset_does_not_affect_other_sessions(
    local_agent
):

    agent, _ = local_agent

    first_session = str(uuid4())
    second_session = str(uuid4())

    agent_module.ask_agent(
        agent,
        "First portfolio AAPL.",
        session_id=first_session
    )

    agent_module.ask_agent(
        agent,
        "Second portfolio MSFT.",
        session_id=second_session
    )

    agent_module.reset_agent_session(
        agent,
        first_session
    )

    answer, _ = agent_module.ask_agent(
        agent,
        "Recall my allocation.",
        session_id=second_session
    )

    assert "Second portfolio MSFT." in answer

    assert "First portfolio AAPL." not in answer


def test_langgraph_system_prompt_present(
    local_agent
):

    agent, fake_model = local_agent

    agent_module.ask_agent(
        agent,
        "Hello NEXUS.",
        session_id=str(uuid4())
    )

    model_messages = (
        fake_model.invoke.call_args.args[0]
    )

    assert isinstance(
        model_messages[0],
        SystemMessage
    )

    assert "NEXUS" in model_messages[0].content



def test_langgraph_executes_registered_tool(
    local_agent, monkeypatch
):

    agent, fake_model = local_agent

    from agent import tools as financial_tool_module

    market_result = {
        "assets": ["AAPL", "MSFT"],
        "observations": 1000,
    }

    monkeypatch.setattr(
        financial_tool_module,
        "get_assets",
        lambda: market_result
    )

    fake_model.invoke.side_effect = [
        AIMessage(
            content="",
            tool_calls=[
                {
                    "name": "get_market_data",
                    "args": {},
                    "id": "real-tool-001",
                    "type": "tool_call",
                }
            ]
        ),
        AIMessage(
            content="Market data retrieved."
        ),
    ]

    answer, messages = agent_module.ask_agent(
        agent,
        "Retrieve available market data.",
        session_id=str(uuid4())
    )

    assert answer == "Market data retrieved."

    tool_messages = [
        message
        for message in messages
        if isinstance(message, ToolMessage)
    ]

    assert len(tool_messages) == 1

    assert tool_messages[0].name == (
        "get_market_data"
    )

    trace = agent_module.extract_tool_trace(
        agent_module.get_current_turn(messages)
    )

    assert trace == [
        {
            "tool_name": "get_market_data",
            "tool_call_id": "real-tool-001",
            "status": "success",
        }
    ]



def test_extract_string_answer():

    assert agent_module.extract_answer(
        "Portfolio analysis completed."
    ) == "Portfolio analysis completed."


def test_extract_structured_answer():

    answer = agent_module.extract_answer(
        [
            {
                "type": "text",
                "text": "Portfolio analysis completed.",
            }
        ]
    )

    assert answer == (
        "Portfolio analysis completed."
    )


def test_extract_multiple_text_blocks():

    answer = agent_module.extract_answer(
        [
            {
                "type": "text",
                "text": "Portfolio optimized.",
            },
            {
                "type": "text",
                "text": "Risk calculated.",
            },
        ]
    )

    assert "Portfolio optimized." in answer

    assert "Risk calculated." in answer


def test_extract_empty_answer():

    assert not agent_module.extract_answer([])



def test_extract_tool_trace_ignores_normal_messages():

    messages = [
        HumanMessage(
            content="Analyze portfolio."
        ),
        AIMessage(
            content="Analysis completed."
        ),
    ]

    assert agent_module.extract_tool_trace(
        messages
    ) == []


def test_extract_successful_trace():

    messages = [
        ToolMessage(
            content="Success",
            name="historical_backtest",
            tool_call_id="backtest-001",
            status="success"
        )
    ]

    trace = agent_module.extract_tool_trace(
        messages
    )

    assert trace == [
        {
            "tool_name": "historical_backtest",
            "tool_call_id": "backtest-001",
            "status": "success",
        }
    ]


def test_extract_error_trace():

    messages = [
        ToolMessage(
            content="Invalid weights",
            name="portfolio_risk_analysis",
            tool_call_id="risk-error-001",
            status="error"
        )
    ]

    trace = agent_module.extract_tool_trace(
        messages
    )

    assert trace[0]["status"] == "error"


def test_extract_current_turn():

    messages = [
        HumanMessage(
            content="First question"
        ),
        AIMessage(
            content="First answer"
        ),
        HumanMessage(
            content="Second question"
        ),
        AIMessage(
            content="Second answer"
        ),
    ]

    current_turn = (
        agent_module.get_current_turn(messages)
    )

    assert len(current_turn) == 2

    assert current_turn[0].content == (
        "Second question"
    )

    assert current_turn[1].content == (
        "Second answer"
    )


def test_extract_current_turn_empty():

    assert agent_module.get_current_turn([]) == []



def test_short_history_preserved():

    messages = [
        HumanMessage(content="Question"),
        AIMessage(content="Answer"),
    ]

    result = agent_module.get_recent_messages(
        messages
    )

    assert result == messages


def test_long_history_is_trimmed():

    messages = []

    for index in range(100):

        messages.extend([
            HumanMessage(
                content=f"Question {index}"
            ),
            AIMessage(
                content=f"Answer {index}"
            ),
        ])

    recent = agent_module.get_recent_messages(
        messages
    )

    assert len(recent) <= (
        agent_module.MAX_HISTORY_MESSAGES
    )

    assert isinstance(
        recent[0],
        HumanMessage
    )

    assert recent[-1].content == "Answer 99"


def test_recent_history_retains_latest_question():

    messages = []

    for index in range(50):

        messages.extend([
            HumanMessage(
                content=f"Question {index}"
            ),
            AIMessage(
                content=f"Answer {index}"
            ),
        ])

    messages.append(
        HumanMessage(
            content="Latest portfolio question."
        )
    )

    recent = agent_module.get_recent_messages(
        messages
    )

    assert recent[-1].content == (
        "Latest portfolio question."
    )



def test_all_eight_financial_tools_registered():

    names = {
        tool.name
        for tool in agent_module.financial_tools
    }

    expected = {
        "get_market_data",
        "portfolio_optimization",
        "portfolio_risk_analysis",
        "portfolio_transition",
        "monte_carlo_simulation",
        "historical_backtest",
        "portfolio_stress_test",
        "search_financial_documents",
    }

    assert names == expected

    assert len(agent_module.financial_tools) == 8


def test_financial_tool_names_are_unique():

    names = [
        tool.name
        for tool in agent_module.financial_tools
    ]

    assert len(names) == len(set(names))

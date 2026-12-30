
import json
import math
import re

from langchain_core.messages import ToolMessage


SOURCE_ID_PATTERN = re.compile(
    r"^SRC-[a-fA-F0-9]{16}$"
)



def decode_tool_content(content):

    if isinstance(content, dict):

        return content

    if isinstance(content, str):

        try:

            result = json.loads(content)

            if isinstance(result, dict):

                return result

        except (json.JSONDecodeError, TypeError):

            return None

    if isinstance(content, list):

        text_parts = []

        for block in content:

            if isinstance(block, str):

                text_parts.append(block)

            elif isinstance(block, dict):

                if isinstance(block.get("text"), str):

                    text_parts.append(block["text"])

        if text_parts:

            return decode_tool_content(
                "\n".join(text_parts)
            )

    return None



def validate_source(source):

    if not isinstance(source, dict):

        return None

    required_fields = [
        "source_id",
        "document_id",
        "filename",
        "title",
        "page_number",
        "similarity_score",
        "text",
        "citation",
    ]

    if any(
        field not in source
        for field in required_fields
    ):

        return None

    string_fields = [
        "source_id",
        "document_id",
        "filename",
        "title",
        "text",
        "citation",
    ]

    for field in string_fields:

        if not isinstance(source[field], str):

            return None

    if not SOURCE_ID_PATTERN.fullmatch(
        source["source_id"]
    ):

        return None

    page_number = source["page_number"]

    if (
        isinstance(page_number, bool)
        or not isinstance(page_number, int)
        or page_number < 1
    ):

        return None

    score = source["similarity_score"]

    if (
        isinstance(score, bool)
        or not isinstance(score, (int, float))
        or not math.isfinite(score)
        or score < -1
        or score > 1
    ):

        return None

    if not source["text"].strip():

        return None

    return {
        field: source[field]
        for field in required_fields
    }



def extract_document_sources(messages):

    sources = {}

    for message in messages:

        if not isinstance(message, ToolMessage):

            continue

        if message.name != "search_financial_documents":

            continue

        if getattr(
            message, "status", "success"
        ) == "error":

            continue

        result = decode_tool_content(
            message.content
        )

        if not result:

            continue

        if result.get("status") != "success":

            continue

        raw_sources = result.get("sources", [])

        if not isinstance(raw_sources, list):

            continue

        for raw_source in raw_sources:

            source = validate_source(raw_source)

            if source is None:

                continue

            source_id = source["source_id"]

            existing = sources.get(source_id)

            if (
                existing is None
                or source["similarity_score"]
                > existing["similarity_score"]
            ):

                sources[source_id] = source

    return list(sources.values())



def validate_answer_citations(answer, sources):

    valid_ids = {
        source["source_id"]
        for source in sources
    }

    citation_pattern = re.compile(
        r"\[(SRC-[a-zA-Z0-9_-]+)\]"
    )

    invalid_ids = set()

    def replace_citation(match):

        source_id = match.group(1)

        if source_id in valid_ids:

            return match.group(0)

        invalid_ids.add(source_id)

        return "[Unverified citation]"

    cleaned_answer = citation_pattern.sub(
        replace_citation,
        answer
    )

    if invalid_ids:

        cleaned_answer += (
            "\n\n**Citation notice:** "
            "One or more document references could not "
            "be verified against retrieved sources."
        )

    return cleaned_answer



def prepare_response_sources(answer, sources):

    response_sources = []

    for source in sources:

        response_sources.append({
            **source,
            "cited": (
                f"[{source['source_id']}]" in answer
            ),
        })

    return response_sources

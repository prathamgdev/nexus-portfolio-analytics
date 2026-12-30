
from pathlib import Path
from uuid import uuid4

from rag.config import (
    MAX_CONTEXT_CHARACTERS,
    MAX_CONTEXT_CHUNKS,
)

from rag.document_loader import (
    PDFDocumentLoader
)

from rag.chunker import (
    FinancialDocumentChunker
)

from rag.embeddings import (
    FinancialEmbeddingEngine
)

from rag.vector_store import (
    FinancialVectorStore
)

from rag.retriever import (
    FinancialDocumentRetriever
)

from test_document_processing import (
    create_sample_pdf
)


def main():

    test_directory = (
        Path("data/vector_store")
        / "_tests"
        / f"retriever_{uuid4().hex}"
    )

    test_directory.mkdir(
        parents=True,
        exist_ok=True
    )

    pdf_path = (
        test_directory
        / "sample_annual_report.pdf"
    )

    create_sample_pdf(pdf_path)


    loader = PDFDocumentLoader()

    chunker = FinancialDocumentChunker()

    engine = FinancialEmbeddingEngine()

    store = FinancialVectorStore(
        persist_directory=(
            test_directory / "database"
        ),
        collection_name="retriever_test"
    )

    retriever = FinancialDocumentRetriever(
        embedding_engine=engine,
        vector_store=store
    )


    empty_result = retriever.retrieve(
        "What are the financial risks?"
    )

    assert empty_result["status"] == (
        "no_results"
    )

    assert empty_result["source_count"] == 0

    print("Empty database handling passed.")


    document = loader.load(pdf_path)

    chunks = chunker.split_document(
        document
    )

    embeddings = engine.embed_chunks(
        chunks
    )

    store.add_chunks(
        chunks,
        embeddings
    )

    print("Sample document indexed.")


    queries = [
        (
            "What was the company's revenue growth?",
            1
        ),
        (
            "What risks arise from interest rates "
            "and market volatility?",
            2
        ),
        (
            "What are management's plans for "
            "artificial intelligence infrastructure?",
            3
        )
    ]

    print("\n" + "=" * 50)
    print("SEMANTIC RETRIEVAL")
    print("=" * 50)

    for query, expected_page in queries:

        result = retriever.retrieve(
            query=query,
            top_k=3
        )

        assert result["status"] == "success"

        assert result["source_count"] >= 1

        best = result["sources"][0]

        assert best["page_number"] == (
            expected_page
        )

        print("\nQuery:", query)

        print(
            "Sources retrieved:",
            result["source_count"]
        )

        print(
            "Best similarity:",
            result["best_similarity"]
        )

        print(
            "Best matching page:",
            best["page_number"]
        )

        print(
            "Citation:",
            best["citation"]
        )

        print(
            "Source ID:",
            best["source_id"]
        )

        print(
            "Context characters:",
            result["context_characters"]
        )

    print("\nSemantic retrieval passed.")


    result = retriever.retrieve(
        "What was the company's revenue growth?",
        top_k=3
    )

    for source in result["sources"]:

        assert source["source_id"].startswith(
            "SRC-"
        )

        assert source["filename"] == (
            "sample_annual_report.pdf"
        )

        assert source["document_id"] == (
            document.document_id
        )

        assert source["source_id"] in (
            result["context"]
        )

        assert source["text"] in (
            result["context"]
        )

    print("Source citation validation passed.")


    repeated = retriever.retrieve(
        "What was the company's revenue growth?",
        top_k=3
    )

    assert [
        source["source_id"]
        for source in result["sources"]
    ] == [
        source["source_id"]
        for source in repeated["sources"]
    ]

    print("Deterministic source IDs passed.")


    assert len(result["context"]) <= (
        MAX_CONTEXT_CHARACTERS
    )

    assert result["source_count"] <= (
        MAX_CONTEXT_CHUNKS
    )

    assert result["context_characters"] == (
        len(result["context"])
    )

    # Exercise the character budget explicitly.

    oversized_source = {
        **result["sources"][0],
        "text": "x" * (
            MAX_CONTEXT_CHARACTERS + 1
        )
    }

    context, included = (
        retriever.build_context(
            [oversized_source]
        )
    )

    assert context == ""

    assert included == []

    # Exercise the maximum source count.

    context, included = (
        retriever.build_context(
            result["sources"] * 20
        )
    )

    assert len(included) <= (
        MAX_CONTEXT_CHUNKS
    )

    assert len(context) <= (
        MAX_CONTEXT_CHARACTERS
    )

    print("Context budget validation passed.")


    strict_result = retriever.retrieve(
        query="What was the company's revenue growth?",
        min_similarity=0.99
    )

    assert strict_result["status"] == (
        "no_results"
    )

    assert strict_result["source_count"] == 0

    print("Relevance filtering passed.")


    unrelated = retriever.retrieve(
        query=(
            "How do I bake a chocolate cake?"
        ),
        min_similarity=0.50
    )

    assert unrelated["status"] == (
        "no_results"
    )

    print("Unrelated query handling passed.")


    filtered = retriever.retrieve(
        query="Financial performance",
        document_id=document.document_id,
        min_similarity=-1
    )

    assert filtered["status"] == "success"

    assert all(
        source["document_id"]
        == document.document_id
        for source in filtered["sources"]
    )

    missing = retriever.retrieve(
        query="Financial performance",
        document_id="missing-document"
    )

    assert missing["status"] == "no_results"

    print("Document filtering passed.")


    invalid_requests = [
        {"query": ""},
        {"query": "   "},
        {"query": None},
        {"query": "a" * 2001},
        {"query": "Revenue", "top_k": 0},
        {"query": "Revenue", "top_k": 16},
        {"query": "Revenue", "top_k": True},
        {
            "query": "Revenue",
            "min_similarity": 1.5
        },
        {
            "query": "Revenue",
            "min_similarity": float("nan")
        },
        {
            "query": "Revenue",
            "document_id": ""
        }
    ]

    for request in invalid_requests:

        try:

            retriever.retrieve(**request)

        except (ValueError, TypeError):

            continue

        raise AssertionError(
            f"Invalid request accepted: {request}"
        )

    print("Invalid request validation passed.")


    final_result = retriever.retrieve(
        query=(
            "What risks arise from interest rates "
            "and market volatility?"
        ),
        top_k=3
    )

    print("\n" + "=" * 50)
    print("NEXUS RESEARCH CONTEXT")
    print("=" * 50)

    print(final_result["context"])


    print("\n" + "=" * 50)
    print("RETRIEVER STATISTICS")
    print("=" * 50)

    statistics = retriever.get_statistics()

    for key, value in statistics.items():

        print(f"{key}: {value}")

    assert statistics["total_documents"] == 1

    assert statistics["total_chunks"] == 3


    store.delete_document(
        document.document_id
    )

    assert store.count() == 0

    print("\n" + "=" * 50)

    print(
        "ALL SEMANTIC RETRIEVAL "
        "CHECKS PASSED."
    )

    print("=" * 50)


if __name__ == "__main__":

    main()

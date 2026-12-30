
from pathlib import Path
from uuid import uuid4

import numpy as np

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

from test_document_processing import (
    create_sample_pdf
)


def main():

    # Separate test directory.
    # Production vector data is not modified.

    test_directory = (
        Path("data/vector_store")
        / "_tests"
        / uuid4().hex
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

    document = loader.load(pdf_path)

    chunker = FinancialDocumentChunker()

    chunks = chunker.split_document(
        document
    )

    print("\nDocument loaded successfully.")

    print("Document chunks:", len(chunks))


    engine = FinancialEmbeddingEngine()

    print("\n" + "=" * 50)
    print("EMBEDDING ENGINE")
    print("=" * 50)

    for key, value in (
        engine.get_model_information().items()
    ):

        print(f"{key}: {value}")

    embeddings = engine.embed_chunks(
        chunks
    )

    print(
        "\nEmbedding shape:",
        embeddings.shape
    )

    assert embeddings.shape == (
        len(chunks),
        384
    )

    assert np.isfinite(embeddings).all()

    norms = np.linalg.norm(
        embeddings,
        axis=1
    )

    assert np.allclose(
        norms,
        1.0,
        atol=1e-4
    )

    print("Embedding validation passed.")


    store = FinancialVectorStore(
        persist_directory=(
            test_directory / "database"
        ),
        collection_name="quantshift_test"
    )

    assert store.count() == 0

    result = store.add_chunks(
        chunks,
        embeddings
    )

    print("\n" + "=" * 50)
    print("VECTOR DATABASE")
    print("=" * 50)

    print(result)

    assert store.count() == len(chunks)

    assert store.document_exists(
        document.document_id
    )


    store.add_chunks(
        chunks,
        embeddings
    )

    assert store.count() == len(chunks)

    print("\nDuplicate prevention passed.")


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
    print("SEMANTIC SEARCH")
    print("=" * 50)

    for query, expected_page in queries:

        query_embedding = (
            engine.embed_query(query)
        )

        results = store.search(
            query_embedding,
            top_k=3
        )

        assert results

        best = results[0]

        print("\nQuery:", query)

        print(
            "Best matching page:",
            best["page_number"]
        )

        print(
            "Similarity:",
            best["similarity_score"]
        )

        print(
            "Text:",
            best["text"][:200]
        )

        assert best["page_number"] == (
            expected_page
        )

        assert all(
            -1.0 <= item["similarity_score"] <= 1.0
            for item in results
        )

    print("\nSemantic search passed.")


    query_embedding = engine.embed_query(
        "Financial performance"
    )

    filtered = store.search(
        query_embedding,
        top_k=3,
        document_id=document.document_id
    )

    assert filtered

    assert all(
        item["document_id"]
        == document.document_id
        for item in filtered
    )

    missing = store.search(
        query_embedding,
        top_k=3,
        document_id="nonexistent-document"
    )

    assert missing == []

    print("Document filtering passed.")


    retrieved_chunks = (
        store.get_document_chunks(
            document.document_id
        )
    )

    assert len(retrieved_chunks) == len(chunks)

    print("Document chunk retrieval passed.")


    reopened_store = FinancialVectorStore(
        persist_directory=(
            test_directory / "database"
        ),
        collection_name="quantshift_test"
    )

    assert reopened_store.count() == len(chunks)

    assert reopened_store.document_exists(
        document.document_id
    )

    print("Persistent collection reopening passed.")


    print("\n" + "=" * 50)
    print("DATABASE STATISTICS")
    print("=" * 50)

    statistics = store.get_statistics()

    for key, value in statistics.items():

        print(f"{key}: {value}")

    assert statistics["total_documents"] == 1

    assert statistics["total_chunks"] == len(chunks)


    deletion = store.delete_document(
        document.document_id
    )

    assert deletion["chunks_deleted"] == (
        len(chunks)
    )

    assert store.count() == 0

    assert not store.document_exists(
        document.document_id
    )

    assert store.search(
        query_embedding
    ) == []

    print("\nDocument deletion passed.")

    print("\n" + "=" * 50)

    print(
        "ALL EMBEDDING AND VECTOR STORE "
        "CHECKS PASSED."
    )

    print("=" * 50)

    print(
        "\nTest files stored at:",
        test_directory
    )


if __name__ == "__main__":

    main()

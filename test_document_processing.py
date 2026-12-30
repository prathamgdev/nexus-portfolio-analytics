
from pathlib import Path
from tempfile import TemporaryDirectory

import pymupdf

from rag.document_loader import (
    PDFDocumentLoader
)

from rag.chunker import (
    FinancialDocumentChunker
)



def create_sample_pdf(path):

    sections = [

        """
        QUANTSHIFT SAMPLE ANNUAL REPORT

        Financial Performance

        Total revenue increased from $100 million
        to $125 million during the financial year.

        Net income increased from $15 million
        to $20 million.

        Operating margins improved because of
        increased operational efficiency.

        The company maintained a strong cash
        position throughout the reporting period.
        """,

        """
        RISK FACTORS

        The company faces exposure to interest
        rate fluctuations and market volatility.

        A significant portion of revenue depends
        on technology sector demand.

        Supply chain disruptions could negatively
        affect operating profitability.

        Management monitors liquidity risk and
        maintains diversified funding sources.
        """,

        """
        INVESTMENT OUTLOOK

        Management expects continued investment
        in artificial intelligence infrastructure.

        Capital expenditure is projected to
        increase over the next financial year.

        The company intends to maintain a
        disciplined capital allocation strategy.

        Future performance remains subject to
        macroeconomic uncertainty and competition.
        """
    ]

    with pymupdf.open() as pdf:

        for section in sections:

            page = pdf.new_page()

            remaining = page.insert_textbox(
                pymupdf.Rect(
                    50, 50, 550, 780
                ),
                section.strip(),
                fontsize=12
            )

            if remaining < 0:

                raise RuntimeError(
                    "Sample text did not fit."
                )

        pdf.set_metadata({
            "title": "QuantShift Sample Annual Report",
            "author": "QuantShift"
        })

        pdf.save(path)



def main():

    with TemporaryDirectory() as directory:

        path = (
            Path(directory)
            / "sample_annual_report.pdf"
        )

        create_sample_pdf(path)

        loader = PDFDocumentLoader()

        document = loader.load(path)

        print("\n" + "=" * 50)

        print("DOCUMENT INFORMATION")

        print("=" * 50)

        print("Filename:", document.filename)

        print("Title:", document.title)

        print("Author:", document.author)

        print(
            "Document ID:",
            document.document_id[:16]
        )

        print(
            "Total pages:",
            document.total_pages
        )

        print(
            "Extracted pages:",
            document.extracted_pages
        )

        print(
            "Total characters:",
            document.total_characters
        )

        chunker = FinancialDocumentChunker()

        chunks = chunker.split_document(
            document
        )

        statistics = chunker.get_statistics(
            chunks
        )

        print("\n" + "=" * 50)

        print("CHUNK STATISTICS")

        print("=" * 50)

        for key, value in statistics.items():

            print(f"{key}: {value}")

        print("\n" + "=" * 50)

        print("GENERATED CHUNKS")

        print("=" * 50)

        for chunk in chunks:

            print(
                f"\nPage: {chunk.page_number}"
            )

            print(
                f"Chunk: {chunk.chunk_index}"
            )

            print(
                f"Tokens: {chunk.token_count}"
            )

            print(
                f"Text: {chunk.text[:250]}"
            )


        assert document.total_pages == 3

        assert document.extracted_pages == 3

        assert len(chunks) >= 3

        assert all(
            chunk.token_count <= 180
            for chunk in chunks
        )

        assert {
            chunk.page_number
            for chunk in chunks
        } == {1, 2, 3}

        assert len({
            chunk.chunk_id
            for chunk in chunks
        }) == len(chunks)

        # Force smaller chunks to exercise splitting.

        small_chunker = FinancialDocumentChunker(
            chunk_size=40,
            chunk_overlap=8
        )

        small_chunks = (
            small_chunker.split_document(
                document
            )
        )

        assert len(small_chunks) > len(chunks)

        assert all(
            chunk.token_count <= 40
            for chunk in small_chunks
        )

        print("\nAll document processing checks passed.")


if __name__ == "__main__":

    main()

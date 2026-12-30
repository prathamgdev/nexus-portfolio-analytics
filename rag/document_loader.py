
import hashlib
import re

from pathlib import Path
from dataclasses import dataclass

import pymupdf

from rag.config import (
    ALLOWED_EXTENSIONS,
    MAX_FILE_SIZE_BYTES,
    MAX_FILE_SIZE_MB,
    MAX_PDF_PAGES,
    MAX_DOCUMENT_CHARACTERS,
)



@dataclass
class DocumentPage:

    page_number: int

    text: str

    character_count: int


@dataclass
class LoadedDocument:

    document_id: str

    filename: str

    title: str

    author: str

    total_pages: int

    extracted_pages: int

    total_characters: int

    file_size_bytes: int

    pages: list[DocumentPage]



class PDFDocumentLoader:

    @staticmethod
    def validate_file(file_path):

        path = Path(file_path)

        if not path.exists():

            raise FileNotFoundError(
                f"Document not found: {path.name}"
            )

        if not path.is_file():

            raise ValueError(
                "The supplied path is not a file."
            )

        if path.suffix.lower() not in ALLOWED_EXTENSIONS:

            raise ValueError(
                "Only PDF documents are supported."
            )

        size = path.stat().st_size

        if size == 0:

            raise ValueError(
                "The uploaded document is empty."
            )

        if size > MAX_FILE_SIZE_BYTES:

            raise ValueError(
                f"PDF exceeds the "
                f"{MAX_FILE_SIZE_MB} MB limit."
            )

        return path


    @staticmethod
    def generate_document_id(file_path):

        sha256 = hashlib.sha256()

        with open(file_path, "rb") as file:

            while True:

                block = file.read(65536)

                if not block:
                    break

                sha256.update(block)

        return sha256.hexdigest()


    @staticmethod
    def clean_text(text):

        text = text.replace("\x00", "")

        text = text.replace("\r\n", "\n")

        text = text.replace("\r", "\n")

        text = re.sub(
            r"[ \t]+",
            " ",
            text
        )

        text = re.sub(
            r"\n{3,}",
            "\n\n",
            text
        )

        return text.strip()


    def load(self, file_path):

        path = self.validate_file(
            file_path
        )

        document_id = (
            self.generate_document_id(path)
        )

        pages = []

        total_characters = 0

        try:

            with pymupdf.open(path) as pdf:

                if not pdf.is_pdf:

                    raise ValueError(
                        "The file is not a valid PDF."
                    )

                if pdf.needs_pass:

                    raise ValueError(
                        "Password-protected PDFs "
                        "are not supported."
                    )

                total_pages = len(pdf)

                if total_pages == 0:

                    raise ValueError(
                        "The PDF contains no pages."
                    )

                if total_pages > MAX_PDF_PAGES:

                    raise ValueError(
                        f"PDF exceeds the "
                        f"{MAX_PDF_PAGES}-page limit."
                    )

                metadata = pdf.metadata or {}

                title = (
                    metadata.get("title")
                    or path.stem
                )

                author = (
                    metadata.get("author")
                    or "Unknown"
                )

                for index, page in enumerate(pdf):

                    raw_text = page.get_text(
                        "text",
                        sort=True
                    )

                    text = self.clean_text(
                        raw_text
                    )

                    if not text:

                        continue

                    character_count = len(text)

                    total_characters += (
                        character_count
                    )

                    if (
                        total_characters
                        > MAX_DOCUMENT_CHARACTERS
                    ):

                        raise ValueError(
                            "Extracted document text "
                            "exceeds the processing limit."
                        )

                    pages.append(
                        DocumentPage(
                            page_number=index + 1,
                            text=text,
                            character_count=character_count
                        )
                    )

        except pymupdf.FileDataError as error:

            raise ValueError(
                "Unable to read the PDF. "
                "The document may be corrupted."
            ) from error

        if not pages:

            raise ValueError(
                "No extractable text was found. "
                "Scanned PDFs requiring OCR "
                "are not currently supported."
            )

        return LoadedDocument(
            document_id=document_id,
            filename=path.name,
            title=title,
            author=author,
            total_pages=total_pages,
            extracted_pages=len(pages),
            total_characters=total_characters,
            file_size_bytes=path.stat().st_size,
            pages=pages
        )

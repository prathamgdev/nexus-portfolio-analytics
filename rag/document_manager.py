
import hashlib
import json
import os
import re

from pathlib import Path
from datetime import datetime, timezone
from threading import RLock
from functools import lru_cache
from uuid import uuid4

from rag.config import (
    DOCUMENTS_DIR,
    VECTOR_STORE_DIR,
    MAX_FILE_SIZE_BYTES,
    MAX_FILE_SIZE_MB,
    DEFAULT_TOP_K,
    DEFAULT_MIN_SIMILARITY,
)

from rag.document_loader import PDFDocumentLoader
from rag.chunker import FinancialDocumentChunker
from rag.embeddings import FinancialEmbeddingEngine
from rag.vector_store import FinancialVectorStore
from rag.retriever import FinancialDocumentRetriever


class FinancialDocumentManager:

    def __init__(
        self,
        documents_directory=None,
        vector_directory=None
    ):

        self.documents_directory = Path(
            documents_directory
            if documents_directory is not None
            else DOCUMENTS_DIR
        )

        self.documents_directory.mkdir(
            parents=True,
            exist_ok=True
        )

        self.registry_path = (
            self.documents_directory
            / "registry.json"
        )

        self.lock = RLock()

        self.loader = PDFDocumentLoader()

        self.embedding_engine = (
            FinancialEmbeddingEngine()
        )

        self.vector_store = FinancialVectorStore(
            persist_directory=(
                vector_directory
                if vector_directory is not None
                else VECTOR_STORE_DIR
            )
        )

        self.retriever = FinancialDocumentRetriever(
            embedding_engine=self.embedding_engine,
            vector_store=self.vector_store
        )

        self.registry = self.load_registry()



    def load_registry(self):

        if not self.registry_path.exists():
            return {}

        with self.registry_path.open(
            "r",
            encoding="utf-8"
        ) as file:

            registry = json.load(file)

        if not isinstance(registry, dict):

            raise ValueError(
                "Invalid document registry."
            )

        return registry


    def save_registry(self):

        temporary_path = (
            self.documents_directory
            / f"registry_{uuid4().hex}.tmp"
        )

        try:

            with temporary_path.open(
                "w",
                encoding="utf-8"
            ) as file:

                json.dump(
                    self.registry,
                    file,
                    indent=2,
                    ensure_ascii=False
                )

                file.flush()

                os.fsync(file.fileno())

            os.replace(
                temporary_path,
                self.registry_path
            )

        finally:

            temporary_path.unlink(
                missing_ok=True
            )



    @staticmethod
    def validate_filename(filename):

        if not isinstance(filename, str):

            raise ValueError(
                "Invalid filename."
            )

        filename = filename.replace(
            "\\", "/"
        ).split("/")[-1].strip()

        if not filename:

            raise ValueError(
                "Filename cannot be empty."
            )

        if len(filename) > 255:

            raise ValueError(
                "Filename is too long."
            )

        if any(
            ord(character) < 32
            for character in filename
        ):

            raise ValueError(
                "Filename contains invalid characters."
            )

        if Path(filename).suffix.lower() != ".pdf":

            raise ValueError(
                "Only PDF documents are supported."
            )

        return filename


    @staticmethod
    def validate_document_id(document_id):

        if (
            not isinstance(document_id, str)
            or not re.fullmatch(
                r"[a-f0-9]{64}",
                document_id
            )
        ):

            raise ValueError(
                "Invalid document ID."
            )

        return document_id


    @staticmethod
    def validate_content(content):

        if not isinstance(content, bytes):

            raise TypeError(
                "Document content must be bytes."
            )

        if not content:

            raise ValueError(
                "The uploaded document is empty."
            )

        if len(content) > MAX_FILE_SIZE_BYTES:

            raise ValueError(
                f"PDF exceeds the "
                f"{MAX_FILE_SIZE_MB} MB limit."
            )

        if not content.startswith(b"%PDF-"):

            raise ValueError(
                "The uploaded file is not a PDF."
            )



    def upload_document(
        self,
        filename,
        content
    ):

        filename = self.validate_filename(
            filename
        )

        self.validate_content(content)

        document_id = hashlib.sha256(
            content
        ).hexdigest()

        with self.lock:

            if document_id in self.registry:

                if not self.vector_store.document_exists(
                    document_id
                ):

                    raise RuntimeError(
                        "Document index is inconsistent."
                    )

                return {
                    "status": "duplicate",
                    "message": (
                        "This document is already indexed."
                    ),
                    "document": dict(
                        self.registry[document_id]
                    )
                }

            pdf_path = (
                self.documents_directory
                / f"{document_id}.pdf"
            )

            # from an earlier failed upload.

            if self.vector_store.document_exists(
                document_id
            ):

                self.vector_store.delete_document(
                    document_id
                )

            pdf_path.unlink(missing_ok=True)

            try:

                pdf_path.write_bytes(content)

                document = self.loader.load(
                    pdf_path
                )

                # Preserve the original upload name,
                # rather than the internal hashed name.

                document.filename = filename

                if document.title == pdf_path.stem:

                    document.title = Path(
                        filename
                    ).stem

                chunker = FinancialDocumentChunker()

                chunks = chunker.split_document(
                    document
                )

                statistics = chunker.get_statistics(
                    chunks
                )

                embeddings = (
                    self.embedding_engine.embed_chunks(
                        chunks
                    )
                )

                self.vector_store.add_chunks(
                    chunks,
                    embeddings
                )

                record = {
                    "document_id": document_id,
                    "filename": filename,
                    "title": document.title,
                    "author": document.author,
                    "total_pages": document.total_pages,
                    "extracted_pages": document.extracted_pages,
                    "total_characters": document.total_characters,
                    "file_size_bytes": len(content),
                    "total_chunks": len(chunks),
                    "chunk_statistics": statistics,
                    "uploaded_at": datetime.now(
                        timezone.utc
                    ).isoformat(),
                    "status": "indexed"
                }

                self.registry[document_id] = record

                self.save_registry()

            except Exception:

                # unsuccessful ingestion.

                self.registry.pop(
                    document_id,
                    None
                )

                try:

                    self.vector_store.delete_document(
                        document_id
                    )

                finally:

                    pdf_path.unlink(
                        missing_ok=True
                    )

                raise

            return {
                "status": "success",
                "message": (
                    "Document uploaded and indexed."
                ),
                "document": dict(record)
            }



    def list_documents(self):

        with self.lock:

            documents = [
                dict(document)
                for document in self.registry.values()
            ]

            documents.sort(
                key=lambda item: item["uploaded_at"],
                reverse=True
            )

            return documents


    def get_document(self, document_id):

        document_id = self.validate_document_id(
            document_id
        )

        with self.lock:

            document = self.registry.get(
                document_id
            )

            if document is None:

                raise KeyError(
                    "Document not found."
                )

            return dict(document)


    def get_document_chunks(self, document_id):

        with self.lock:

            document = self.get_document(
                document_id
            )

            chunks = (
                self.vector_store.get_document_chunks(
                    document_id
                )
            )

            return {
                "document": document,
                "chunk_count": len(chunks),
                "chunks": chunks
            }



    def search_documents(
        self,
        query,
        top_k=DEFAULT_TOP_K,
        document_id=None,
        min_similarity=DEFAULT_MIN_SIMILARITY
    ):

        with self.lock:

            if document_id is not None:

                self.get_document(
                    document_id
                )

            return self.retriever.retrieve(
                query=query,
                top_k=top_k,
                document_id=document_id,
                min_similarity=min_similarity
            )



    def delete_document(self, document_id):

        document_id = self.validate_document_id(
            document_id
        )

        with self.lock:

            document = self.get_document(
                document_id
            )

            pdf_path = (
                self.documents_directory
                / f"{document_id}.pdf"
            )

            deletion = (
                self.vector_store.delete_document(
                    document_id
                )
            )

            pdf_path.unlink(
                missing_ok=True
            )

            self.registry.pop(
                document_id
            )

            try:

                self.save_registry()

            except Exception:

                self.registry[document_id] = document

                raise

            return {
                "status": "success",
                "document_id": document_id,
                "filename": document["filename"],
                "chunks_deleted": deletion[
                    "chunks_deleted"
                ],
                "message": (
                    "Document deleted successfully."
                )
            }



    def get_statistics(self):

        with self.lock:

            documents = self.list_documents()

            statistics = (
                self.retriever.get_statistics()
            )

            return {
                **statistics,

                "registered_documents": len(
                    documents
                ),

                "total_pages": sum(
                    item["total_pages"]
                    for item in documents
                ),

                "total_file_size_bytes": sum(
                    item["file_size_bytes"]
                    for item in documents
                ),

                "total_extracted_characters": sum(
                    item["total_characters"]
                    for item in documents
                ),

                "maximum_file_size_mb": (
                    MAX_FILE_SIZE_MB
                ),

                "supported_formats": ["PDF"],

                "ocr_supported": False,

                "local_embeddings": True
            }



_manager_lock = RLock()


@lru_cache(maxsize=1)
def _create_document_manager():

    return FinancialDocumentManager()


def get_document_manager():

    with _manager_lock:

        return _create_document_manager()

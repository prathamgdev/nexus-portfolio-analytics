
from dataclasses import dataclass, asdict
from functools import lru_cache

from transformers import AutoTokenizer

from langchain_text_splitters import (
    RecursiveCharacterTextSplitter
)

from rag.config import (
    CHUNK_SIZE,
    CHUNK_OVERLAP,
    EMBEDDING_MODEL,
)

from rag.document_loader import (
    LoadedDocument
)



@dataclass
class DocumentChunk:

    chunk_id: str

    document_id: str

    filename: str

    title: str

    page_number: int

    chunk_index: int

    text: str

    character_count: int

    token_count: int

    def to_dict(self):

        return asdict(self)

    def get_metadata(self):

        return {
            "document_id": self.document_id,
            "filename": self.filename,
            "title": self.title,
            "page_number": self.page_number,
            "chunk_index": self.chunk_index,
            "character_count": self.character_count,
            "token_count": self.token_count
        }



@lru_cache(maxsize=1)
def get_tokenizer():

    return AutoTokenizer.from_pretrained(
        EMBEDDING_MODEL,
        local_files_only=True
    )



class FinancialDocumentChunker:

    def __init__(
        self,
        chunk_size=CHUNK_SIZE,
        chunk_overlap=CHUNK_OVERLAP
    ):

        if chunk_size <= 0:

            raise ValueError(
                "Chunk size must be positive."
            )

        if not 0 <= chunk_overlap < chunk_size:

            raise ValueError(
                "Chunk overlap must be non-negative "
                "and smaller than chunk size."
            )

        if chunk_size > 250:

            raise ValueError(
                "Chunk size exceeds the supported "
                "embedding token budget."
            )

        self.chunk_size = chunk_size

        self.chunk_overlap = chunk_overlap

        self.tokenizer = get_tokenizer()

        self.splitter = (
            RecursiveCharacterTextSplitter(
                chunk_size=chunk_size,
                chunk_overlap=chunk_overlap,
                length_function=self.count_tokens,
                separators=[
                    "\n\n",
                    "\n",
                    ". ",
                    "; ",
                    ", ",
                    " ",
                    ""
                ],
                keep_separator=True,
                strip_whitespace=True
            )
        )


    def count_tokens(self, text):

        return len(
            self.tokenizer.encode(
                text,
                add_special_tokens=False,
                truncation=False,
                verbose=False
            )
        )


    def split_document(
        self,
        document: LoadedDocument
    ):

        chunks = []

        chunk_index = 0

        for page in document.pages:

            page_chunks = (
                self.splitter.split_text(
                    page.text
                )
            )

            for text in page_chunks:

                text = text.strip()

                if not text:

                    continue

                token_count = (
                    self.count_tokens(text)
                )

                if token_count > self.chunk_size:

                    raise ValueError(
                        "Generated chunk exceeds "
                        "the configured token limit."
                    )

                chunk_id = (
                    f"{document.document_id}"
                    f"_p{page.page_number}"
                    f"_c{chunk_index}"
                )

                chunks.append(
                    DocumentChunk(
                        chunk_id=chunk_id,
                        document_id=document.document_id,
                        filename=document.filename,
                        title=document.title,
                        page_number=page.page_number,
                        chunk_index=chunk_index,
                        text=text,
                        character_count=len(text),
                        token_count=token_count
                    )
                )

                chunk_index += 1

        if not chunks:

            raise ValueError(
                "No searchable chunks could "
                "be generated."
            )

        return chunks


    def get_statistics(self, chunks):

        if not chunks:

            return {
                "total_chunks": 0,
                "total_characters": 0,
                "total_tokens": 0,
                "average_chunk_size": 0,
                "average_tokens": 0,
                "minimum_tokens": 0,
                "maximum_tokens": 0,
                "pages_covered": 0
            }

        character_counts = [
            chunk.character_count
            for chunk in chunks
        ]

        token_counts = [
            chunk.token_count
            for chunk in chunks
        ]

        return {
            "total_chunks": len(chunks),

            "total_characters": sum(
                character_counts
            ),

            "total_tokens": sum(
                token_counts
            ),

            "average_chunk_size": round(
                sum(character_counts)
                / len(chunks),
                2
            ),

            "average_tokens": round(
                sum(token_counts)
                / len(chunks),
                2
            ),

            "minimum_tokens": min(
                token_counts
            ),

            "maximum_tokens": max(
                token_counts
            ),

            "pages_covered": len({
                chunk.page_number
                for chunk in chunks
            })
        }

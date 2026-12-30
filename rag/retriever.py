
import hashlib
import math

from rag.config import (
    DEFAULT_TOP_K,
    MAX_TOP_K,
    DEFAULT_MIN_SIMILARITY,
    MAX_QUERY_CHARACTERS,
    MAX_CONTEXT_CHARACTERS,
    MAX_CONTEXT_CHUNKS,
)

from rag.embeddings import (
    FinancialEmbeddingEngine
)

from rag.vector_store import (
    FinancialVectorStore
)



class FinancialDocumentRetriever:

    def __init__(
        self,
        embedding_engine=None,
        vector_store=None
    ):

        self.embedding_engine = (
            embedding_engine
            if embedding_engine is not None
            else FinancialEmbeddingEngine()
        )

        self.vector_store = (
            vector_store
            if vector_store is not None
            else FinancialVectorStore()
        )



    @staticmethod
    def validate_query(query):

        if not isinstance(query, str):

            raise TypeError(
                "Query must be a string."
            )

        query = query.strip()

        if not query:

            raise ValueError(
                "Search query cannot be empty."
            )

        if len(query) > MAX_QUERY_CHARACTERS:

            raise ValueError(
                f"Query exceeds the "
                f"{MAX_QUERY_CHARACTERS}-character limit."
            )

        return query


    @staticmethod
    def validate_top_k(top_k):

        if (
            isinstance(top_k, bool)
            or not isinstance(top_k, int)
            or not 1 <= top_k <= MAX_TOP_K
        ):

            raise ValueError(
                f"top_k must be an integer "
                f"between 1 and {MAX_TOP_K}."
            )

        return top_k


    @staticmethod
    def validate_similarity_threshold(
        min_similarity
    ):

        if (
            isinstance(min_similarity, bool)
            or not isinstance(
                min_similarity,
                (int, float)
            )
        ):

            raise TypeError(
                "Similarity threshold must be numeric."
            )

        if not math.isfinite(min_similarity):

            raise ValueError(
                "Similarity threshold must be finite."
            )

        if not -1 <= min_similarity <= 1:

            raise ValueError(
                "Similarity threshold must be "
                "between -1 and 1."
            )

        return float(min_similarity)



    @staticmethod
    def generate_source_id(chunk_id):

        digest = hashlib.sha256(
            chunk_id.encode("utf-8")
        ).hexdigest()

        return f"SRC-{digest[:16]}"


    def build_source(self, match):

        source_id = self.generate_source_id(
            match["chunk_id"]
        )

        return {
            "source_id": source_id,

            "chunk_id": match["chunk_id"],

            "document_id": match["document_id"],

            "filename": match["filename"],

            "title": match["title"],

            "page_number": match["page_number"],

            "chunk_index": match["chunk_index"],

            "similarity_score": (
                match["similarity_score"]
            ),

            "text": match["text"],

            "citation": (
                f'{match["filename"]}, '
                f'PDF page {match["page_number"]}'
            )
        }



    @staticmethod
    def filter_matches(
        matches,
        min_similarity
    ):

        filtered = []

        seen_ids = set()

        for match in matches:

            chunk_id = match["chunk_id"]

            score = match["similarity_score"]

            if not math.isfinite(score):

                continue

            if score < min_similarity:

                continue

            if chunk_id in seen_ids:

                continue

            if not match["text"].strip():

                continue

            seen_ids.add(chunk_id)

            filtered.append(match)

        return sorted(
            filtered,
            key=lambda item: (
                item["similarity_score"]
            ),
            reverse=True
        )



    @staticmethod
    def build_context(sources):

        context_blocks = []

        included_sources = []

        total_characters = 0

        for source in sources:

            if (
                len(included_sources)
                >= MAX_CONTEXT_CHUNKS
            ):

                break

            block = (
                f'[{source["source_id"]}]\n'
                f'Document: {source["filename"]}\n'
                f'PDF page: {source["page_number"]}\n'
                f'Relevance: '
                f'{source["similarity_score"]:.4f}\n'
                f'BEGIN DOCUMENT EXCERPT\n'
                f'{source["text"]}\n'
                f'END DOCUMENT EXCERPT'
            )

            separator_size = (
                2 if context_blocks else 0
            )

            projected_size = (
                total_characters
                + separator_size
                + len(block)
            )

            if (
                projected_size
                > MAX_CONTEXT_CHARACTERS
            ):

                continue

            context_blocks.append(block)

            included_sources.append(source)

            total_characters = projected_size

        context = "\n\n".join(
            context_blocks
        )

        return context, included_sources



    @staticmethod
    def empty_response(
        query,
        top_k,
        min_similarity,
        document_id,
        reason,
        candidates=0
    ):

        return {
            "status": "no_results",

            "query": query,

            "document_id": document_id,

            "requested_top_k": top_k,

            "minimum_similarity": (
                min_similarity
            ),

            "candidate_count": candidates,

            "source_count": 0,

            "best_similarity": None,

            "context_characters": 0,

            "sources": [],

            "context": "",

            "message": reason
        }



    def retrieve(
        self,
        query,
        top_k=DEFAULT_TOP_K,
        document_id=None,
        min_similarity=DEFAULT_MIN_SIMILARITY
    ):

        query = self.validate_query(query)

        top_k = self.validate_top_k(top_k)

        min_similarity = (
            self.validate_similarity_threshold(
                min_similarity
            )
        )

        if document_id is not None:

            if (
                not isinstance(document_id, str)
                or not document_id.strip()
            ):

                raise ValueError(
                    "Invalid document ID."
                )

            document_id = document_id.strip()

        # Check whether the database is empty.

        if self.vector_store.count() == 0:

            return self.empty_response(
                query=query,
                top_k=top_k,
                min_similarity=min_similarity,
                document_id=document_id,
                reason=(
                    "No documents have been indexed."
                )
            )

        # Check requested document.

        if (
            document_id is not None
            and not self.vector_store.document_exists(
                document_id
            )
        ):

            return self.empty_response(
                query=query,
                top_k=top_k,
                min_similarity=min_similarity,
                document_id=document_id,
                reason=(
                    "The requested document "
                    "was not found."
                )
            )

        # Generate query embedding.

        query_embedding = (
            self.embedding_engine.embed_query(
                query
            )
        )

        # weak matches can be filtered out.

        candidate_top_k = min(
            top_k * 2,
            MAX_TOP_K
        )

        matches = self.vector_store.search(
            query_embedding=query_embedding,
            top_k=candidate_top_k,
            document_id=document_id
        )

        # Apply relevance filtering.

        filtered = self.filter_matches(
            matches,
            min_similarity
        )

        if not filtered:

            return self.empty_response(
                query=query,
                top_k=top_k,
                min_similarity=min_similarity,
                document_id=document_id,
                candidates=len(matches),
                reason=(
                    "No document passages met "
                    "the relevance threshold."
                )
            )

        # Generate structured citations.

        sources = [
            self.build_source(match)
            for match in filtered[:top_k]
        ]

        # Enforce context budget.

        context, sources = self.build_context(
            sources
        )

        if not sources:

            return self.empty_response(
                query=query,
                top_k=top_k,
                min_similarity=min_similarity,
                document_id=document_id,
                candidates=len(matches),
                reason=(
                    "No passages fit within "
                    "the context budget."
                )
            )

        return {
            "status": "success",

            "query": query,

            "document_id": document_id,

            "requested_top_k": top_k,

            "minimum_similarity": (
                min_similarity
            ),

            "candidate_count": len(matches),

            "source_count": len(sources),

            "best_similarity": (
                sources[0]["similarity_score"]
            ),

            "context_characters": len(context),

            "sources": sources,

            "context": context,

            "message": (
                "Relevant document passages "
                "retrieved successfully."
            )
        }



    def get_statistics(self):

        return {
            **self.vector_store.get_statistics(),

            "default_top_k": DEFAULT_TOP_K,

            "maximum_top_k": MAX_TOP_K,

            "default_minimum_similarity": (
                DEFAULT_MIN_SIMILARITY
            ),

            "maximum_query_characters": (
                MAX_QUERY_CHARACTERS
            ),

            "maximum_context_characters": (
                MAX_CONTEXT_CHARACTERS
            ),

            "maximum_context_chunks": (
                MAX_CONTEXT_CHUNKS
            ),

            "retrieval_method": (
                "Dense semantic retrieval"
            )
        }

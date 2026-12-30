
from pathlib import Path
from threading import RLock

import chromadb
import numpy as np

from rag.config import (
    VECTOR_STORE_DIR,
    COLLECTION_NAME,
    EMBEDDING_DIMENSION,
    EMBEDDING_MODEL,
    DEFAULT_TOP_K,
    MAX_TOP_K,
)



class FinancialVectorStore:

    def __init__(
        self,
        persist_directory=None,
        collection_name=COLLECTION_NAME
    ):

        self.persist_directory = Path(
            persist_directory
            if persist_directory is not None
            else VECTOR_STORE_DIR
        )

        self.persist_directory.mkdir(
            parents=True,
            exist_ok=True
        )

        self.collection_name = collection_name

        self.lock = RLock()

        self.client = chromadb.PersistentClient(
            path=str(self.persist_directory)
        )

        self.collection = (
            self.client.get_or_create_collection(
                name=self.collection_name,
                embedding_function=None,
                metadata={
                    "hnsw:space": "cosine",
                    "embedding_model": EMBEDDING_MODEL,
                    "embedding_dimension": EMBEDDING_DIMENSION
                }
            )
        )

        metadata = self.collection.metadata or {}

        if (
            metadata.get("embedding_model")
            != EMBEDDING_MODEL
        ):

            raise ValueError(
                "Vector store embedding model mismatch."
            )

        if (
            metadata.get("embedding_dimension")
            != EMBEDDING_DIMENSION
        ):

            raise ValueError(
                "Vector store embedding dimension mismatch."
            )



    @staticmethod
    def validate_embeddings(
        embeddings,
        expected_count
    ):

        array = np.asarray(
            embeddings,
            dtype=np.float32
        )

        expected_shape = (
            expected_count,
            EMBEDDING_DIMENSION
        )

        if array.shape != expected_shape:

            raise ValueError(
                f"Expected embedding shape "
                f"{expected_shape}, "
                f"received {array.shape}."
            )

        if not np.isfinite(array).all():

            raise ValueError(
                "Embeddings contain non-finite values."
            )

        norms = np.linalg.norm(
            array,
            axis=1
        )

        if not np.allclose(
            norms,
            1.0,
            atol=1e-4
        ):

            raise ValueError(
                "Embeddings must be normalized."
            )

        return array



    def add_chunks(
        self,
        chunks,
        embeddings
    ):

        if not chunks:

            raise ValueError(
                "No chunks supplied."
            )

        embeddings = self.validate_embeddings(
            embeddings,
            expected_count=len(chunks)
        )

        ids = [
            chunk.chunk_id
            for chunk in chunks
        ]

        if len(ids) != len(set(ids)):

            raise ValueError(
                "Duplicate chunk IDs supplied."
            )

        documents = [
            chunk.text
            for chunk in chunks
        ]

        metadatas = [
            chunk.get_metadata()
            for chunk in chunks
        ]

        batch_size = 256

        with self.lock:

            for start in range(
                0,
                len(chunks),
                batch_size
            ):

                end = start + batch_size

                self.collection.upsert(
                    ids=ids[start:end],

                    embeddings=(
                        embeddings[start:end]
                        .tolist()
                    ),

                    documents=documents[start:end],

                    metadatas=metadatas[start:end]
                )

        return {
            "status": "success",
            "chunks_indexed": len(chunks),
            "total_chunks": self.count()
        }



    def search(
        self,
        query_embedding,
        top_k=DEFAULT_TOP_K,
        document_id=None
    ):

        if (
            isinstance(top_k, bool)
            or not isinstance(top_k, int)
            or not 1 <= top_k <= MAX_TOP_K
        ):

            raise ValueError(
                f"top_k must be an integer "
                f"between 1 and {MAX_TOP_K}."
            )

        query = np.asarray(
            query_embedding,
            dtype=np.float32
        )

        if query.shape != (
            EMBEDDING_DIMENSION,
        ):

            raise ValueError(
                "Invalid query embedding dimensions."
            )

        query = self.validate_embeddings(
            query.reshape(1, -1),
            expected_count=1
        )[0]

        with self.lock:

            total = self.collection.count()

            if total == 0:

                return []

            query_parameters = {
                "query_embeddings": [
                    query.tolist()
                ],
                "n_results": min(top_k, total),
                "include": [
                    "documents",
                    "metadatas",
                    "distances"
                ]
            }

            if document_id is not None:

                query_parameters["where"] = {
                    "document_id": document_id
                }

            results = self.collection.query(
                **query_parameters
            )

        ids = results.get("ids") or [[]]

        documents = (
            results.get("documents") or [[]]
        )

        metadatas = (
            results.get("metadatas") or [[]]
        )

        distances = (
            results.get("distances") or [[]]
        )

        matches = []

        for index, chunk_id in enumerate(ids[0]):

            metadata = metadatas[0][index] or {}

            distance = float(
                distances[0][index]
            )

            similarity = float(
                np.clip(
                    1.0 - distance,
                    -1.0,
                    1.0
                )
            )

            matches.append({
                "chunk_id": chunk_id,

                "document_id": metadata.get(
                    "document_id"
                ),

                "filename": metadata.get(
                    "filename"
                ),

                "title": metadata.get(
                    "title"
                ),

                "page_number": metadata.get(
                    "page_number"
                ),

                "chunk_index": metadata.get(
                    "chunk_index"
                ),

                "text": documents[0][index],

                "similarity_score": round(
                    similarity,
                    6
                ),

                "distance": round(
                    distance,
                    6
                ),

                "metadata": metadata
            })

        return sorted(
            matches,
            key=lambda item: (
                item["similarity_score"]
            ),
            reverse=True
        )



    def document_exists(self, document_id):

        with self.lock:

            result = self.collection.get(
                where={
                    "document_id": document_id
                },
                limit=1,
                include=[]
            )

        return bool(
            result.get("ids")
        )



    def get_document_chunks(
        self,
        document_id
    ):

        with self.lock:

            result = self.collection.get(
                where={
                    "document_id": document_id
                },
                include=[
                    "documents",
                    "metadatas"
                ]
            )

        ids = result.get("ids") or []

        documents = (
            result.get("documents") or []
        )

        metadatas = (
            result.get("metadatas") or []
        )

        chunks = []

        for index, chunk_id in enumerate(ids):

            metadata = metadatas[index] or {}

            chunks.append({
                "chunk_id": chunk_id,
                "text": documents[index],
                **metadata
            })

        return sorted(
            chunks,
            key=lambda item: (
                item.get("chunk_index", 0)
            )
        )



    def delete_document(
        self,
        document_id
    ):

        with self.lock:

            existing = self.collection.get(
                where={
                    "document_id": document_id
                },
                include=[]
            )

            ids = existing.get("ids") or []

            deleted_count = len(ids)

            if ids:

                self.collection.delete(
                    where={
                        "document_id": document_id
                    }
                )

        return {
            "status": "success",
            "document_id": document_id,
            "chunks_deleted": deleted_count,
            "remaining_chunks": self.count()
        }



    def count(self):

        with self.lock:

            return self.collection.count()


    def get_statistics(self):

        with self.lock:

            result = self.collection.get(
                include=["metadatas"]
            )

            total_chunks = self.collection.count()

        metadatas = (
            result.get("metadatas") or []
        )

        document_ids = {
            metadata["document_id"]
            for metadata in metadatas
            if metadata
            and "document_id" in metadata
        }

        return {
            "collection_name": self.collection_name,

            "total_chunks": total_chunks,

            "total_documents": len(document_ids),

            "embedding_dimension": (
                EMBEDDING_DIMENSION
            ),

            "embedding_model": EMBEDDING_MODEL,

            "similarity_metric": "cosine",

            "persistent": True
        }

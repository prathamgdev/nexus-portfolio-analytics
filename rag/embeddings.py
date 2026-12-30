
from functools import lru_cache
from threading import RLock

import numpy as np

from sentence_transformers import (
    SentenceTransformer
)

from rag.config import (
    EMBEDDING_MODEL,
    EMBEDDING_DEVICE,
    EMBEDDING_DIMENSION,
    EMBEDDING_BATCH_SIZE,
)



_model_lock = RLock()


@lru_cache(maxsize=1)
def get_embedding_model():

    return SentenceTransformer(
        EMBEDDING_MODEL,
        device=EMBEDDING_DEVICE,
        local_files_only=True
    )



class FinancialEmbeddingEngine:

    def __init__(self):

        self.model_name = EMBEDDING_MODEL

        self.dimension = EMBEDDING_DIMENSION

        self.batch_size = EMBEDDING_BATCH_SIZE


    @property
    def model(self):

        with _model_lock:

            return get_embedding_model()


    def validate_texts(self, texts):

        if not isinstance(texts, list):

            raise TypeError(
                "Texts must be supplied as a list."
            )

        if not texts:

            raise ValueError(
                "At least one text is required."
            )

        cleaned = []

        for text in texts:

            if not isinstance(text, str):

                raise TypeError(
                    "Every text must be a string."
                )

            text = text.strip()

            if not text:

                raise ValueError(
                    "Empty text cannot be embedded."
                )

            cleaned.append(text)

        return cleaned


    def validate_embeddings(
        self,
        embeddings,
        expected_count
    ):

        embeddings = np.asarray(
            embeddings,
            dtype=np.float32
        )

        expected_shape = (
            expected_count,
            self.dimension
        )

        if embeddings.shape != expected_shape:

            raise ValueError(
                f"Invalid embedding shape: "
                f"{embeddings.shape}. "
                f"Expected {expected_shape}."
            )

        if not np.isfinite(embeddings).all():

            raise ValueError(
                "Embeddings contain invalid values."
            )

        norms = np.linalg.norm(
            embeddings,
            axis=1
        )

        if not np.allclose(
            norms,
            1.0,
            atol=1e-4
        ):

            raise ValueError(
                "Embeddings are not normalized."
            )

        return embeddings


    def embed_texts(self, texts):

        texts = self.validate_texts(texts)

        with _model_lock:

            embeddings = self.model.encode(
                texts,
                batch_size=self.batch_size,
                normalize_embeddings=True,
                convert_to_numpy=True,
                show_progress_bar=False
            )

        return self.validate_embeddings(
            embeddings,
            expected_count=len(texts)
        )


    def embed_query(self, query):

        embeddings = self.embed_texts(
            [query]
        )

        return embeddings[0]


    def embed_chunks(self, chunks):

        if not chunks:

            raise ValueError(
                "No document chunks supplied."
            )

        texts = [
            chunk.text
            for chunk in chunks
        ]

        return self.embed_texts(texts)


    def calculate_similarity(
        self,
        first_text,
        second_text
    ):

        embeddings = self.embed_texts([
            first_text,
            second_text
        ])

        similarity = np.dot(
            embeddings[0],
            embeddings[1]
        )

        return float(
            np.clip(similarity, -1.0, 1.0)
        )


    def get_model_information(self):

        return {
            "model_name": self.model_name,
            "dimension": self.dimension,
            "device": EMBEDDING_DEVICE,
            "batch_size": self.batch_size,
            "normalized": True,
            "local_inference": True,
            "similarity_metric": "cosine"
        }

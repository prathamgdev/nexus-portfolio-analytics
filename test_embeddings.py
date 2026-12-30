from sentence_transformers import SentenceTransformer

model = SentenceTransformer(
    "sentence-transformers/all-MiniLM-L6-v2",
    device="cpu"
)

sentences = [
    "Portfolio diversification reduces investment risk.",
    "Asset allocation helps manage financial risk.",
    "The weather is sunny today."
]

embeddings = model.encode(
    sentences,
    normalize_embeddings=True
)

print("Embedding shape:", embeddings.shape)

print("\nSimilarity matrix:")

print(embeddings @ embeddings.T)

print("\nLocal embedding model is working.")
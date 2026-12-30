
from pathlib import Path



BASE_DIR = Path(__file__).resolve().parent.parent

DATA_DIR = BASE_DIR / "data"

DOCUMENTS_DIR = DATA_DIR / "documents"

VECTOR_STORE_DIR = DATA_DIR / "vector_store"



EMBEDDING_MODEL = (
    "sentence-transformers/all-MiniLM-L6-v2"
)

EMBEDDING_DEVICE = "cpu"

EMBEDDING_DIMENSION = 384

EMBEDDING_BATCH_SIZE = 32



CHUNK_SIZE = 180

CHUNK_OVERLAP = 30

MAX_FILE_SIZE_MB = 25

MAX_FILE_SIZE_BYTES = (
    MAX_FILE_SIZE_MB * 1024 * 1024
)

MAX_PDF_PAGES = 500

MAX_DOCUMENT_CHARACTERS = 5_000_000

ALLOWED_EXTENSIONS = {".pdf"}



COLLECTION_NAME = "quantshift_documents_v1"



DEFAULT_TOP_K = 5

MAX_TOP_K = 15



def initialize_directories():

    DOCUMENTS_DIR.mkdir(
        parents=True,
        exist_ok=True
    )

    VECTOR_STORE_DIR.mkdir(
        parents=True,
        exist_ok=True
    )

DEFAULT_MIN_SIMILARITY = 0.25

MAX_QUERY_CHARACTERS = 2000

MAX_CONTEXT_CHARACTERS = 12000

MAX_CONTEXT_CHUNKS = 8
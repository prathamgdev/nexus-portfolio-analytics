from pathlib import Path

from test_document_processing import (
    create_sample_pdf
)

directory = Path("data")

directory.mkdir(
    parents=True,
    exist_ok=True
)

path = directory / "sample_annual_report.pdf"

create_sample_pdf(path)

print("Sample financial report created:")
print(path.resolve())
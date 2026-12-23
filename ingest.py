"""Index the official NCERT Veena chapter PDF locally."""
import argparse
import re
import sqlite3
import subprocess
import tempfile
from pathlib import Path

from pypdf import PdfReader

ROOT = Path(__file__).resolve().parent


def ocr_page(page, language_dir):
    with tempfile.TemporaryDirectory() as directory:
        image = Path(directory) / "page.png"
        page.render(scale=3.5).to_pil().save(image)
        return subprocess.run(
            ["tesseract", str(image), "stdout", "--tessdata-dir", str(language_dir), "-l", "hin"],
            check=True, capture_output=True, text=True,
        ).stdout


def ingest(pdf, database, language_dir=None, chapter=1, title="किरन"):
    source = f"https://ncert.nic.in/textbook/pdf/ehve1{chapter:02d}.pdf"
    if language_dir:
        from pypdfium2 import PdfDocument
        reader = PdfDocument(pdf)
    else:
        reader = PdfReader(pdf).pages
    pages = []
    for number, page in enumerate(reader, 1):
        text = ocr_page(page, language_dir) if language_dir else page.extract_text()
        body = re.sub(r"\s+", " ", text).strip()
        if len(re.findall(r"[\u0900-\u097f]", body)) >= 30:
            pages.append(("NCERT", 5, "Hindi", "वीणा", "ehve1", chapter, title, number, f"{source}#page={number}", body))
    if not pages:
        raise ValueError("No usable Hindi text was extracted. OCR this PDF with Hindi language data first.")
    with sqlite3.connect(database) as db:
        db.execute("""CREATE TABLE IF NOT EXISTS passages (
            publisher TEXT, grade INTEGER, subject TEXT, book TEXT, edition TEXT,
            chapter INTEGER, chapter_title TEXT, page INTEGER, url TEXT, body TEXT,
            PRIMARY KEY (publisher, grade, subject, book, edition, chapter, page)
        )""")
        db.execute("DELETE FROM passages WHERE publisher=? AND grade=? AND subject=? AND book=? AND edition=? AND chapter=?", pages[0][:6])
        db.executemany("INSERT INTO passages VALUES (?,?,?,?,?,?,?,?,?,?)", pages)
    print(f"Indexed {len(pages)} PDF pages for NCERT Class 5, वीणा, Chapter {chapter}.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("pdf")
    parser.add_argument("--database", default=ROOT / "textbook.sqlite")
    parser.add_argument("--ocr", type=Path, help="Directory containing Tesseract hin.traineddata")
    parser.add_argument("--chapter", type=int, choices=range(1, 13), default=1)
    parser.add_argument("--title")
    args = parser.parse_args()
    if args.chapter != 1 and not args.title:
        parser.error("--title is required for chapters other than 1")
    ingest(args.pdf, args.database, args.ocr, args.chapter, args.title or "किरन")

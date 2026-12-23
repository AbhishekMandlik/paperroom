# Paperroom

A browser-based pilot for teachers preparing Hindi assessments and reviewing handwritten work.

## Run locally

From this directory, run `python3 -m http.server 8000`, then open <http://localhost:8000>. No package installation or API keys are required.

- **Review answers** accepts multiple JPG, PNG or WebP pages. Use rotation and zoom to read handwriting, edit the rubric, enter marks, and download text feedback.
- **Build a paper** accepts teacher-authored questions, model answers, and marking notes. It prints a student paper and a separate teacher guide, with the browser's option to save either as PDF.

Images and form contents stay in the tab. Reloading clears them. This pilot uses teacher-entered questions and marks. Automatic generation, handwriting transcription, and lesson plans need examples and grading context from the pilot teacher.

## Contributing

Create a branch for your change and test both workflows in a browser. Contributors with write access can push a branch directly. Other contributors can fork the repository and open a pull request. Use synthetic answer sheets in the repository.

## Local AI pilot

Install Ollama and run its local server. Pull the vision model with `ollama pull qwen3-vl:4b-instruct`.

```sh
python3 -m venv .venv
.venv/bin/pip install pypdf
curl -fL https://ncert.nic.in/textbook/pdf/ehve101.pdf -o veena-chapter-1.pdf
.venv/bin/python ingest.py veena-chapter-1.pdf
.venv/bin/python server.py
```

Open <http://127.0.0.1:8765>. Select all textbook chapters covered by the exam before uploading the question paper. Confirm each question's prompt and marks, then enter the teacher rubric before grading an answer sheet. The model suggests scores and cites PDF pages from the selected chapters where relevant. Uploads are processed in memory and sent only to the Ollama service on localhost. The GitHub Pages site serves the manual demo. The AI workspace requires the local server.

The source PDF's embedded Hindi text contains garbled characters. On macOS, use the OCR path to build a cleaner index.

```sh
brew install tesseract
.venv/bin/pip install pypdfium2 Pillow
mkdir -p .ocr
curl -fL https://raw.githubusercontent.com/tesseract-ocr/tessdata_best/main/hin.traineddata -o .ocr/hin.traineddata
.venv/bin/python ingest.py veena-chapter-1.pdf --ocr .ocr
```

Keep the downloaded textbook and generated index local. Run `ollama serve` and `.venv/bin/python server.py` in separate terminals when restarting the workspace.

To add another chapter to the selector, download its official chapter PDF and run ingestion with its number and title. For example, use `--chapter 2 --title 'न्याय की कुर्सी'` when indexing `ehve102.pdf`. Reload the workspace to see newly indexed chapters.

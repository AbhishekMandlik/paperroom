# Paperroom

A browser-based pilot for teachers preparing Hindi assessments and reviewing handwritten work.

## Run locally

From this directory, run `python3 -m http.server 8000`, then open <http://localhost:8000>. No package installation or API keys are required.

- **Review answers** accepts multiple JPG, PNG or WebP pages. Use rotation and zoom to read handwriting, edit the rubric, enter marks, and download text feedback.
- **Build a paper** accepts teacher-authored questions, model answers, and marking notes. It prints a student paper and a separate teacher guide, with the browser's option to save either as PDF.

Images and form contents stay in the tab. Reloading clears them. This pilot uses teacher-entered questions and marks. Automatic generation, handwriting transcription, and lesson plans need examples and grading context from the pilot teacher.

## Contributing

Create a branch for your change and test both workflows in a browser. Contributors with write access can push a branch directly. Other contributors can fork the repository and open a pull request. Use synthetic answer sheets in the repository.

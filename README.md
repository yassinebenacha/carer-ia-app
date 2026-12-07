# PrepGenius

**An AI study assistant that turns your own course documents into summaries, quizzes and curated resources.** The interface is in French.

PrepGenius lets a student upload a PDF and get a structured summary, generate a multiple-choice quiz (QCM) from that same document with instant correction, search the web for revision resources with AI ranking, and ask a chatbot about how the platform works.

[![PrepGenius demo video](thumbnails/prepgenius-demo.png)](https://portfolio-pro-phi.vercel.app/videos/prepgenius-demo.mp4)

**Demo video:** 2 min 22 s, English narration with subtitles, recorded on the live app with a demo account. Captions and narration script: [demo/](demo/).

| | |
|---|---|
| **Live app** | https://prepgenius.pages.dev |
| **Repository** | https://github.com/yassinebenacha/carer-ia-app |
| **Portfolio page** | https://portfolio-pro-phi.vercel.app/projects/prepgenius |

## Problem and solution

Revision takes more time than studying: course material arrives as long PDFs, writing practice questions by hand is slow, and finding good resources online means searching many sites. PrepGenius automates the three steps from a single document.

## Features

- **PDF summary:** upload a PDF or paste text and get a structured summary, exportable to PDF.
- **QCM from a PDF:** the document is chunked, embedded and stored in a Qdrant vector database, and questions are generated from its content. Choose the number of questions and the mode, answer, then get a score and a detailed correction.
- **AI resource search:** web results fetched with SerpApi, then classified and ranked with Gemini. Categories include courses, exams and QCM.
- **PrepGenius Bot:** a chat assistant scoped to questions about the platform. It declines off-topic questions by design.
- **Health endpoint:** `GET /health` reports service status.
- **LLM fallback chain:** Gemini first, then Groq, then NVIDIA.
- Firebase authentication for sign-up and sign-in.

## Screenshots

| Home | Summary | QCM |
|---|---|---|
| ![Home](screenshots/01-home.png) | ![Summary](screenshots/02-summary.png) | ![QCM](screenshots/03-qcm.png) |

## Architecture

```mermaid
flowchart LR
  A[React<br/>Cloudflare Pages] --> B[FastAPI<br/>REST API]
  B --> C[PDF extraction<br/>PyMuPDF]
  C --> D[Embeddings + Qdrant<br/>stored for the quiz generator]
  D --> E[LLM APIs<br/>Gemini, Groq, NVIDIA fallbacks]
  B --> F[SerpApi<br/>web search]
```

![Architecture](assets/architecture-card.png)

```text
backend/            FastAPI app
  app/routers/      health, summary, qcm, search, chatbot
  app/services/     gemini, pdf_extractor, embedding, qdrant_service
my-project/         React frontend
  src/pages/        HomePage, Resume, QCM, AISearchAgent
  src/components/   ChatInterface, Navbar, Footer
```

## Stack

| Layer | Technologies |
|---|---|
| Frontend | React, React Router, Tailwind CSS, Framer Motion, Axios, jsPDF, Firebase Auth |
| Backend | FastAPI, Uvicorn, Pydantic, Python |
| AI and retrieval | Google Gemini (Groq and NVIDIA as fallbacks), Sentence Transformers, Qdrant |
| Search | SerpApi |
| Documents | PyMuPDF |

## Install

Requirements: Python 3.8+, Node.js 14+.

```bash
# backend
cd backend
pip install -r requirements.txt
cp .env.example .env     # add your API keys (for example SERPAPI_KEY, GEMINI_API_KEY)
python -m uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
# API on http://localhost:8000, interactive docs on /docs

# frontend (new terminal)
cd my-project
npm install
npm start                # http://localhost:3000
```

## Usage

1. Create an account or sign in.
2. **Résumé:** upload a PDF, press "Générer le résumé", optionally export to PDF.
3. **QCM:** upload a PDF, choose the number of questions and the mode, generate, answer, press "Corriger maintenant".
4. **Recherche:** type a query, pick a category, read the ranked results.
5. Use the chat bubble for questions about the platform.

## API

| Method and path | Purpose |
|---|---|
| `POST /api/summarize/pdf` | Summary of a PDF |
| `POST /api/generate-qcm` | Generate a quiz |
| `POST /api/search`, `GET /api/search/types` | AI resource search |
| `POST /api/chat`, `GET /api/chat/history/{session_id}`, `POST /api/chat/new-session` | Chatbot |
| `GET /health` | Service health |

## Known issues and limitations

- Summaries can show raw markdown table pipes instead of a rendered table.
- The chatbot only answers questions about the platform and refuses anything else.
- AI search is slow: 14.5 seconds for one query in my test run, returning 5 of 10 results.
- The interface and generated content are in French. There is no language switch.
- Quality depends on the PDF text layer and on the external LLM and search APIs. Free-tier limits apply.
- The live backend runs on a temporary host and can be unavailable.
- No LICENSE file in the repository yet.

## Links

- Live: https://prepgenius.pages.dev
- Repository: https://github.com/yassinebenacha/carer-ia-app
- Author: Yassine Ben Acha, https://portfolio-pro-phi.vercel.app/

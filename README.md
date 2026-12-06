# GrowthPilot AI 🚀
### Your Autonomous Multi-Agent Digital Growth Team

GrowthPilot AI is an autonomous, multi-agent digital growth platform designed to help small businesses improve their online presence, attract customers, and grow through AI-powered research, strategy, content creation, and campaign planning.

Instead of relying on a single AI assistant, GrowthPilot coordinates eight specialized AI agents that collaborate to understand a business, identify growth opportunities, and develop actionable marketing strategies.

## 🎯 Problem Statement

Small businesses often struggle with digital marketing because they lack dedicated marketing teams, technical expertise, and the resources required to conduct market research, optimize online visibility, create content, and measure performance.

GrowthPilot AI addresses this challenge by bringing these capabilities together in one intelligent platform.

## 💡 Our Solution

GrowthPilot AI operates as an autonomous digital growth firm.

A business owner provides their business information and growth objectives. The Orchestrator then coordinates specialized agents to research, analyze, plan, and prepare growth activities.

The platform produces evidence-aware recommendations and actionable deliverables while keeping business owners in control of external actions.

## 🤖 The Eight AI Agents

| Agent | Responsibility |
|---|---|
| Orchestrator | Understands business goals, creates task assignments, and coordinates the workflow. |
| Market Research | Researches competitors, market trends, and growth opportunities. |
| Business Audit | Evaluates digital presence, business information, and conversion opportunities. |
| SEO/GEO | Identifies local SEO, search visibility, and AI discovery opportunities. |
| Strategy | Converts research and audit findings into prioritized growth strategies. |
| Content Creation | Generates marketing content, social media drafts, and promotional materials. |
| Campaign Execution | Prepares structured campaign plans for human approval. |
| Performance Optimization | Develops measurement frameworks and optimization recommendations. |

## ⚙️ How It Works

1. **Business Onboarding:** The owner creates a business profile and provides relevant information.
2. **Goal Definition:** The owner describes the desired business growth outcome.
3. **Intelligent Orchestration:** The Orchestrator assigns tasks to specialized agents.
4. **Parallel Research:** Market Research, Business Audit, and SEO/GEO work independently.
5. **Strategy Development:** The Strategy Agent synthesizes upstream findings.
6. **Content Generation:** The Content Agent prepares marketing assets.
7. **Campaign Preparation:** The Campaign Agent prepares proposed activities and requests approval.
8. **Performance Optimization:** The Performance Agent develops measurement and improvement recommendations.

## 🛡️ Human Approval and Responsible AI

GrowthPilot is designed with human oversight.

- External publishing and campaign execution require explicit human approval.
- Advertising expenditure must not happen without authorization.
- Research findings distinguish verified evidence, assumptions, and recommendations.
- Unavailable information is not treated as proof that something does not exist.
- Live performance metrics are not fabricated when integrations are unavailable.
- Workflow state and agent execution results are persisted for tracking and recovery.

## 🏗️ Technology Stack

**Frontend**
- React
- TypeScript
- TanStack Start
- Vite
- Clerk Authentication

**Backend**
- Python
- FastAPI
- LangGraph
- PostgreSQL
- LangGraph PostgreSQL Checkpointer

**AI and Research**
- Ollama
- Qwen3 4B
- Structured LLM outputs
- Olostep web research integration

**Deployment**
- Vercel for the frontend
- Separate backend hosting for the FastAPI application
- PostgreSQL database

## 📂 Project Structure

```text
GrowthPilot/
├── backend/
│   ├── app/
│   │   ├── agents/
│   │   ├── api/
│   │   ├── services/
│   │   └── llm/
│   ├── tests/
│   └── requirements.txt
├── src/
│   ├── components/
│   ├── hooks/
│   ├── routes/
│   ├── services/
│   ├── store/
│   └── lib/
├── docs/
├── package.json
└── README.md
```

## 🚀 Running Locally

### Prerequisites

- Node.js and npm
- Python 3.11
- PostgreSQL
- Ollama
- Git

### 1. Clone the repository

```bash
git clone https://github.com/SriPriya240906/GrowthPilot.git
cd GrowthPilot
```

### 2. Start PostgreSQL

Start your PostgreSQL server and configure the database using the backend configuration.

### 3. Start Ollama

```bash
ollama serve
```

Pull the configured model if it is not already installed:

```bash
ollama pull qwen3:4b
```

### 4. Start the backend

```powershell
cd backend
python -m venv venv
.\venv\Scripts\Activate.ps1
pip install -r requirements.txt
python -m uvicorn app.main:app --reload --port 8000
```

Configure the required backend environment variables before starting the application.

Backend API: `http://localhost:8000`

API documentation: `http://localhost:8000/docs`

### 5. Start the frontend

Open another terminal:

```bash
npm install
npm run dev -- --port 8080
```

Frontend: `http://localhost:8080`

Configure the required frontend environment variables, including the authentication and backend API settings.

## 🔐 Environment Variables

Keep credentials and API keys in local environment files.

Never commit:
- `.env` files
- API keys
- Database passwords
- Authentication secrets
- Private credentials

Use environment-variable examples containing placeholders when sharing configuration.

## 🧪 Testing

The backend includes tests for:
- Agent specialization and output validation
- Agent isolation
- Workflow execution context
- Human approval and checkpoint resume
- Structured output recovery
- Production repair scenarios

Run the focused test suite:

```powershell
cd backend
.\venv\Scripts\python.exe -m unittest tests.test_execution_context tests.test_agent_isolation tests.test_agent_specialization tests.test_production_repairs -v
```

## 🌱 Vision

Our vision is to make intelligent digital growth capabilities accessible to small businesses by transforming traditional marketing workflows into coordinated, AI-powered operations.

**GrowthPilot AI — Research. Strategize. Create. Grow.**

---

*Built as an AI multi-agent project for the Agents track.*

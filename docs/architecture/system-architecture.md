# GrowthPilot AI – System Architecture

## 1. Project Overview

### 1.1 Project Name

**GrowthPilot AI**

### 1.2 Project Description

GrowthPilot AI is an autonomous multi-agent digital growth firm designed to help small businesses improve their online presence, attract customers, and achieve measurable business growth.

The system uses a central AI Orchestrator and specialized agents that collaborate to research, analyze, plan, create content, prepare campaigns, and optimize business growth activities.

Instead of relying on a single AI assistant, GrowthPilot AI coordinates multiple specialized agents through a shared workflow, allowing them to work independently or collaboratively depending on task dependencies.

### 1.3 Hackathon Track

**Agents Track**

The project demonstrates autonomous agent behavior through:

- Goal interpretation and task planning.
- Intelligent agent selection and delegation.
- Parallel and sequential agent execution.
- Shared business context and agent communication.
- Tool selection and execution.
- Output validation and failure recovery.
- Human approval for consequential actions.
- Continuous performance analysis and replanning.

### 1.4 Target Users

Small business owners, initially focusing on:

- Restaurants
- Cafés
- Bakeries
- Other local businesses

### 1.5 Core Objective

To provide small businesses with an AI-powered growth system that can independently analyze their digital presence, identify growth opportunities, develop strategies, prepare marketing activities, and continuously improve results while keeping business owners in control of consequential decisions.

### 1.6 Core Design Principles

1. **Autonomy:** Agents independently complete assigned tasks within defined permissions.
2. **Collaboration:** Agents share relevant information and build on one another's results.
3. **Goal-driven execution:** Every workflow is guided by the business owner's objective.
4. **Tool-based intelligence:** Agents use real tools and external data sources wherever practical.
5. **Verifiability:** Agent outputs and completed actions are validated.
6. **Human control:** Consequential external actions require appropriate authorization.
7. **Fault tolerance:** Failures are handled through bounded retries, fallbacks, and clear reporting.
8. **Continuous improvement:** Performance results inform future decisions and strategies.

---

## 2. System Components and Agent Responsibilities

GrowthPilot AI consists of a central orchestration layer, specialized AI agents, shared workflow state, an external tool layer, a human approval mechanism, and a persistence layer.

### 2.1 Central Orchestrator

The Orchestrator is the central decision-making component responsible for coordinating the multi-agent workflow.

Responsibilities:

- Interpret the business owner's goal.
- Break the goal into manageable tasks.
- Create and update the execution plan.
- Select appropriate agents for each task.
- Identify dependencies between tasks.
- Execute independent tasks in parallel.
- Coordinate sequential agent execution.
- Maintain shared workflow state.
- Validate agent outputs.
- Handle failures, retries, and fallbacks.
- Request human approval when required.
- Determine the next action based on completed results.

The Orchestrator coordinates agents rather than performing every specialized task itself.

### 2.2 Business Onboarding

Business Onboarding is an intake workflow, not an independent specialist agent.

Responsibilities:

- Collect business name and business type.
- Collect location and target audience.
- Understand products or services.
- Identify the business's current digital presence.
- Collect the owner's primary growth objective.
- Validate required information.
- Create the initial business context for the Orchestrator.

### 2.3 Market Research Agent

**Purpose:** Understand the market, competitors, and target audience.

Responsibilities:

- Research relevant competitors.
- Identify market trends and opportunities.
- Analyze competitor positioning.
- Understand customer needs and audience characteristics.
- Identify potential growth opportunities.
- Return findings with supporting sources where available.

**Expected output:** Market research report containing competitor insights, audience observations, opportunities, and source references.

### 2.4 Business Audit Agent

**Purpose:** Evaluate the business's existing digital presence.

Responsibilities:

- Analyze the business website.
- Inspect available digital channels.
- Identify usability and conversion issues.
- Evaluate business information consistency.
- Identify strengths and weaknesses.
- Recommend improvements.

**Expected output:** Business audit report containing findings, issues, strengths, and prioritized recommendations.

### 2.5 SEO/GEO Agent

**Purpose:** Improve search engine and generative engine visibility.

Responsibilities:

- Analyze website search visibility.
- Identify relevant keywords and search intent.
- Evaluate on-page SEO opportunities.
- Identify local SEO improvements.
- Evaluate structured data and content discoverability.
- Recommend improvements for generative engine visibility.

**Expected output:** SEO/GEO report containing keyword opportunities, technical observations, local visibility recommendations, and optimization priorities.

### 2.6 Strategy Agent

**Purpose:** Convert research and audit findings into an actionable growth strategy.

Responsibilities:

- Analyze outputs from Market Research, Business Audit, and SEO/GEO agents.
- Identify important growth opportunities.
- Prioritize recommendations based on impact and feasibility.
- Define measurable objectives and key performance indicators.
- Develop an actionable growth roadmap.
- Assign suitable tasks to downstream agents.

**Expected output:** Prioritized growth strategy with objectives, recommendations, action items, and measurable success indicators.

### 2.7 Content Creation Agent

**Purpose:** Create marketing content aligned with the approved growth strategy.

Responsibilities:

- Generate social media content.
- Create captions and promotional copy.
- Suggest content ideas and posting schedules.
- Generate website and SEO content.
- Adapt content to the business's target audience.
- Check generated content against business context and brand guidelines.

**Expected output:** Content drafts, captions, creative briefs, and content calendar suggestions.

### 2.8 Campaign Execution Agent

**Purpose:** Prepare and execute authorized marketing activities.

Responsibilities:

- Convert approved strategies into campaign tasks.
- Prepare campaign configurations and promotional content.
- Select appropriate connected execution tools.
- Check required permissions and approval status.
- Execute only authorized consequential actions.
- Record execution results and external references.
- Report failed or partially completed actions.

**Expected output:** Campaign execution report containing prepared actions, approval records, execution status, and results.

### 2.9 Performance Optimization Agent

**Purpose:** Measure results and identify improvements.

Responsibilities:

- Collect available campaign performance data.
- Analyze relevant KPIs.
- Compare actual results with objectives.
- Identify successful and underperforming activities.
- Recommend optimization opportunities.
- Provide findings to the Orchestrator for replanning.

**Expected output:** Performance report containing measured metrics, observations, and recommended next actions.

### 2.10 Shared Infrastructure

The agents operate through shared infrastructure consisting of:

- **Shared Workflow State:** Stores business context, task plans, agent outputs, execution status, and approval information.
- **Tool Layer:** Provides controlled access to search, website analysis, SEO, campaign, and analytics tools.
- **Persistence Layer:** Stores business information, workflow records, agent results, and execution history.
- **Approval Layer:** Controls consequential actions through explicit human authorization.
- **Verification Layer:** Checks agent outputs and confirms whether external actions actually succeeded.

---

## 3. Multi-Agent Execution Architecture

### 3.1 Architecture Pattern

GrowthPilot AI uses a **centralized orchestration architecture with specialized agents and shared state**.

The Orchestrator controls the overall workflow. Specialized agents perform assigned tasks and return structured results to the shared state.

Agents do not independently bypass the Orchestrator to execute unrelated tasks.

### 3.2 Execution Strategy

The system uses a hybrid execution model combining parallel and sequential execution.

| Stage | Components | Execution |
|---|---|---|
| 1 | Business Onboarding | Sequential |
| 2 | Market Research, Business Audit, SEO/GEO | Parallel |
| 3 | Strategy | Sequential |
| 4 | Content Creation | Sequential |
| 5 | Campaign Preparation | Sequential |
| 6 | Human Approval | Interrupt and wait |
| 7 | Campaign Execution | Approval-dependent |
| 8 | Performance Optimization | After execution or data availability |
| 9 | Orchestrator Replanning | Conditional loop |

### 3.3 Workflow Explanation

**Stage 1 – Business Intake**

The business owner provides business information and a growth objective. The onboarding workflow validates the information and initializes the business context.

**Stage 2 – Initial Analysis**

The Orchestrator delegates three independent tasks:

- Market Research Agent researches competitors and customers.
- Business Audit Agent evaluates the current digital presence.
- SEO/GEO Agent identifies search visibility opportunities.

These agents can work in parallel because their initial analysis tasks do not depend on one another.

**Stage 3 – Strategy Development**

The Strategy Agent receives the completed analysis reports, identifies opportunities, and produces a prioritized growth plan.

**Stage 4 – Content Development**

The Content Creation Agent uses the approved strategy and business context to prepare relevant marketing content.

**Stage 5 – Campaign Preparation**

The Campaign Execution Agent prepares campaign actions and identifies which permissions and external integrations are required.

**Stage 6 – Human Approval**

The workflow pauses when an action requires authorization. The business owner reviews the proposed actions and approves or rejects them.

**Stage 7 – Campaign Execution**

Only approved actions are executed. The system records the actual result of each action.

**Stage 8 – Performance Analysis**

The Performance Optimization Agent analyzes available performance data and compares results against the defined objectives.

**Stage 9 – Continuous Improvement**

The Orchestrator evaluates performance recommendations and decides whether another research, strategy, content, or campaign cycle is necessary.

### 3.4 Conditional Execution

The Orchestrator must make decisions based on task results and dependencies.

Examples:

- If the website URL is unavailable, the Business Audit Agent reports the limitation rather than inventing findings.
- If a research report is incomplete, the Orchestrator can request a bounded retry.
- If a task is irrelevant to the business goal, the Orchestrator can omit it from the plan.
- If campaign approval is denied, execution stops for that action.
- If performance data is unavailable, the system reports that optimization cannot yet be measured reliably.

---

## 4. Orchestrator Decision-Making and Task Delegation

### 4.1 Goal Interpretation

The Orchestrator receives the business goal and converts it into a structured objective.

Example:

Business goal: Increase online orders by 20%.

The Orchestrator identifies the required analysis, possible growth opportunities, relevant agents, dependencies, and measurable outcomes.

### 4.2 Dynamic Task Planning

The Orchestrator creates a task plan containing:

- Unique task identifier.
- Task description.
- Assigned agent.
- Task priority.
- Dependencies.
- Required input data.
- Expected output.
- Current status.
- Retry information.

The plan must adapt to the business goal rather than always executing every agent in a fixed sequence.

### 4.3 Agent Delegation

Each task is assigned to the appropriate specialist based on its responsibility and required capabilities.

The Orchestrator provides the agent with:

- Relevant business context.
- Task objective.
- Available previous results.
- Allowed tools.
- Expected output format.
- Execution constraints.

### 4.4 Output Verification

After an agent completes a task, the Orchestrator checks:

- Whether the output follows the expected structure.
- Whether required fields are present.
- Whether findings are supported by available evidence.
- Whether the output addresses the assigned objective.
- Whether any important limitations or failures are reported.

Invalid or incomplete outputs are not automatically treated as successful results.

### 4.5 Next-Action Selection

After receiving results, the Orchestrator determines the next action.

Possible decisions include:

- Assign another task.
- Start an independent task.
- Wait for a dependency.
- Request a correction.
- Retry a failed task.
- Use an approved fallback.
- Request human approval.
- Complete the workflow.
- Start another optimization cycle.

---

## 5. Shared LangGraph State and Agent Communication

### 5.1 Shared State Design

GrowthPilot AI uses a shared LangGraph state to maintain context throughout workflow execution.

The initial core state includes:

| State Field | Purpose |
|---|---|
| `business_profile` | Business information and context |
| `business_goal` | Owner's growth objective |
| `task_plan` | Orchestrator's execution plan |
| `agent_results` | Outputs from individual agents |
| `pending_tasks` | Tasks waiting to run |
| `completed_tasks` | Successfully completed tasks |
| `failed_tasks` | Failed tasks and error details |
| `approval_status` | Human approval state |
| `execution_history` | Record of workflow activity |
| `next_action` | Orchestrator's next decision |

Additional metadata such as workflow status, timestamps, retry counts, and task identifiers may be introduced as implementation requires.

### 5.2 Communication Model

Agents communicate through the shared workflow state and structured task results.

The communication process is:

1. The Orchestrator assigns a task.
2. The assigned agent reads the relevant business context.
3. The agent performs its work using permitted tools.
4. The agent returns a structured result.
5. The result is stored in shared state.
6. The Orchestrator evaluates the result.
7. Dependent agents receive the relevant results as input.

### 5.3 Structured Agent Outputs

Agent results should contain:

- Agent name.
- Task identifier.
- Task status.
- Summary.
- Detailed findings.
- Evidence and source references where applicable.
- Recommendations.
- Limitations.
- Errors, if any.

Structured outputs allow the Orchestrator to validate results and make reliable decisions.

### 5.4 State Consistency

The system must avoid accidental overwriting of results when parallel agents update shared state.

Each agent should write to its own result entry or use a controlled state-update mechanism. The Orchestrator remains responsible for consolidating results and updating task status.

---

## 6. Tool Selection and Permission Architecture

### 6.1 Tool Layer

Agents use tools to obtain external information and perform authorized operations.

Potential tool categories include:

- Web search and research.
- Website retrieval and analysis.
- SEO and keyword research.
- Business and competitor information.
- Content generation.
- Social media integrations.
- Campaign management.
- Performance analytics.

Specific providers will be selected based on API availability, reliability, cost, and hackathon requirements.

### 6.2 Tool Selection

Agents should select tools based on:

- The assigned task.
- Required information or operation.
- Tool capabilities.
- Available credentials and integrations.
- Permission restrictions.
- Rate limits and cost constraints.

The system should not call tools unnecessarily.

### 6.3 Permission Categories

**Read-only operations**

Examples:

- Researching competitors.
- Inspecting publicly accessible websites.
- Retrieving available analytics.
- Analyzing search visibility.

**Preparation operations**

Examples:

- Drafting social media content.
- Preparing campaign configurations.
- Generating recommendations.
- Creating content calendars.

**Consequential operations**

Examples:

- Publishing content.
- Sending marketing messages.
- Launching paid advertising.
- Spending advertising budgets.
- Modifying external business accounts.

Consequential operations require appropriate explicit authorization.

### 6.4 Tool Execution Controls

Every tool execution must be checked against the agent's permissions and task requirements.

The system must:

- Validate the requested operation.
- Check required permissions.
- Enforce configured limits.
- Prevent unauthorized execution.
- Record tool calls and outcomes.
- Verify the actual result.

Agents must never treat a successful tool request submission as proof that the intended external action succeeded.

---

## 7. Human Approval and Safety Architecture

### 7.1 Approval Requirement

Human approval is required before consequential external actions.

The approval mechanism must be integrated into the workflow rather than implemented as a visual-only dashboard feature.

### 7.2 Approval Workflow

1. The Campaign Execution Agent prepares the proposed action.
2. The system creates an approval request.
3. The request includes the action, content, target, and relevant execution details.
4. The workflow pauses.
5. The business owner reviews the request.
6. The owner approves or rejects it.
7. The workflow resumes according to the decision.
8. The system records the decision and execution outcome.

### 7.3 Approval Status

The approval system should support:

- Pending.
- Approved.
- Rejected.
- Expired or cancelled, where applicable.

### 7.4 Safety Rules

- Agents cannot approve their own consequential actions.
- Rejected actions must not execute.
- Approval must apply to the specific proposed action.
- Changes to an approved action may require new authorization.
- Approval must not bypass permission checks.
- Execution must remain within configured limits.
- All approval decisions must be recorded.

### 7.5 LangGraph Interrupts

LangGraph workflow interruption and resumption will be used for approval checkpoints.

The workflow must preserve its state while waiting for the business owner's decision and resume from the appropriate point after the decision.

---

## 8. Failure Recovery and Reliability

### 8.1 Failure Handling Strategy

Failures are treated as explicit workflow outcomes rather than silently ignored.

The system distinguishes between:

- Temporary tool failures.
- Permanent tool failures.
- Incomplete agent outputs.
- Invalid outputs.
- Missing business information.
- Permission failures.
- External execution failures.

### 8.2 Retry Mechanism

Retries are permitted for recoverable failures.

The retry system must:

- Enforce a maximum retry count.
- Record every attempt.
- Avoid infinite retry loops.
- Use appropriate delays where necessary.
- Stop retrying non-recoverable errors.
- Report unresolved failures to the Orchestrator.

### 8.3 Fallback Mechanism

When a preferred tool is unavailable, the system may use an alternative tool if it is approved and suitable for the task.

Fallback results must clearly identify their source and any limitations.

### 8.4 Partial Failure Handling

One agent's failure should not automatically invalidate unrelated successful tasks.

For example, if the SEO/GEO Agent fails but Market Research and Business Audit succeed, the Orchestrator can preserve their results and decide whether Strategy can proceed with an explicit missing-data limitation or should wait for recovery.

### 8.5 Execution Verification

External actions must be verified using actual tool responses or available external status information.

The system must distinguish between:

- Requested.
- Submitted.
- Confirmed successful.
- Failed.
- Unknown or unverified.

An unverified action must never be reported as successfully completed.

---

## 9. Execution History and Observability

### 9.1 Execution Logging

The system records important workflow events, including:

- Workflow creation.
- Task planning.
- Agent assignment.
- Agent start and completion.
- Tool invocation.
- Tool response.
- Validation results.
- Retry attempts.
- Errors and fallbacks.
- Approval requests and decisions.
- External execution outcomes.
- Workflow completion.

### 9.2 Agent Activity Monitoring

The frontend should be able to display:

- Current workflow status.
- Active agents.
- Pending tasks.
- Completed tasks.
- Failed tasks.
- Agent outputs.
- Approval requests.
- Execution history.

### 9.3 Traceability

Every workflow, task, agent result, tool execution, and approval request should have appropriate identifiers to support tracing and debugging.

---

## 10. Technology Architecture

The project uses the following technology direction:

| Component | Technology |
|---|---|
| Frontend | React + TypeScript |
| Frontend Framework | TanStack Start |
| Backend | Python + FastAPI |
| Agent Orchestration | LangGraph |
| AI Models | Existing LLM APIs, selected by availability and cost |
| Database | PostgreSQL |
| ORM | SQLAlchemy |
| Database Migrations | Alembic |
| Authentication | Clerk |
| Vector Storage | pgvector, if required by retrieval needs |
| External Tools | Search, website analysis, SEO and analytics APIs |
| Deployment | Cloud-hosted frontend, backend and database |

### 10.1 Frontend Responsibilities

- Business onboarding.
- Business dashboard.
- Growth goal management.
- Agent activity monitoring.
- Research and audit reports.
- Strategy and content review.
- Campaign management.
- Approval controls.
- Performance analytics.

### 10.2 Backend Responsibilities

- Authentication and authorization.
- Business and goal management.
- Workflow creation and management.
- LangGraph execution.
- Agent coordination.
- Tool integration.
- Approval processing.
- Persistence and execution history.
- API communication with the frontend.

### 10.3 Database Responsibilities

PostgreSQL stores persistent application information, including:

- User and business relationships.
- Business profiles.
- Business goals.
- Workflow records.
- Task information.
- Agent results.
- Approval records.
- Tool execution records.
- Execution history.

The database schema must represent actual product requirements rather than frontend demonstration data.

---

## 11. End-to-End System Workflow

The complete GrowthPilot AI workflow is:

1. Business owner signs in.
2. Business owner creates or selects a business.
3. Business onboarding collects business information.
4. Owner provides a growth goal.
5. The Orchestrator interprets the goal.
6. The Orchestrator creates a dynamic task plan.
7. Market Research, Business Audit, and SEO/GEO agents perform initial analysis in parallel when applicable.
8. The Orchestrator validates and consolidates the results.
9. The Strategy Agent develops a growth plan.
10. The Content Creation Agent prepares marketing content.
11. The Campaign Execution Agent prepares campaign actions.
12. The system requests human approval for consequential actions.
13. Approved actions are executed through authorized tools.
14. Execution results are verified and recorded.
15. The Performance Optimization Agent analyzes available results.
16. The Orchestrator evaluates recommendations and decides whether to replan.
17. The workflow completes or enters another optimization cycle.

---

## 12. Implementation and Development Principles

The architecture will be implemented incrementally.

### 12.1 Development Rules

1. Build one concrete module at a time.
2. Complete and test each module before moving forward.
3. Preserve working application functionality.
4. Inspect existing code before modifying files.
5. Avoid unnecessary changes to established components.
6. Prefer real integrations wherever practical.
7. Clearly label simulated or unavailable data.
8. Validate agent outputs and external execution results.
9. Keep consequential actions behind approval controls.
10. Maintain a working demonstration throughout development.

### 12.2 Implementation Order

The planned implementation sequence is:

1. Complete system architecture.
2. Complete project foundation and integration configuration.
3. Implement secure backend authentication and business ownership.
4. Implement the LangGraph shared state and workflow foundation.
5. Implement the Orchestrator.
6. Implement specialized agents individually.
7. Implement tool integrations and agent collaboration.
8. Implement approval, safety, and failure recovery.
9. Connect the frontend to real backend workflows.
10. Complete integration testing and hackathon deployment.

### 12.3 Hackathon Demonstration Goal

The final demonstration should show a real business owner submitting a growth objective, the Orchestrator dynamically planning tasks, specialized agents collaborating, real tools providing information, a strategy being generated, an approval checkpoint preventing unauthorized execution, and performance analysis informing the next decision.

The demonstration should emphasize actual agent behavior, tool use, collaboration, verification, and controlled autonomy rather than simply displaying AI-generated text.

---

## 13. Architecture Completion Criteria

Phase 1 is considered complete when:

- Agent responsibilities and boundaries are defined.
- The Orchestrator's responsibilities are documented.
- Parallel and sequential execution are defined.
- Shared state and communication are documented.
- Tool selection and permissions are defined.
- Human approval checkpoints are specified.
- Failure recovery and verification are documented.
- Execution logging requirements are defined.
- The architecture is consistent with the planned technology stack.

**Document Status:** Phase 1 Architecture Specification – Initial Complete Draft.
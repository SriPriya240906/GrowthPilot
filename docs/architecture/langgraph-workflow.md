# GrowthPilot AI – LangGraph Workflow Design

## 1. Purpose

This document defines how GrowthPilot AI uses LangGraph to coordinate specialized agents, manage shared state, execute tasks, handle failures, request human approval, and continuously optimize business growth workflows.

The graph is controlled by a central Orchestrator and uses conditional routing, parallel execution, structured agent outputs, and checkpoint-based workflow persistence.

## 2. Graph Architecture

### 2.1 Main Workflow

The workflow follows this high-level structure:

```text
START
  |
  v
Business Context Validation
  |
  v
Orchestrator Planning
  |
  v
Initial Task Dispatch
  |
  +-------------------+-------------------+
  |                   |                   |
  v                   v                   v
Market Research    Business Audit      SEO/GEO
  |                   |                   |
  +-------------------+-------------------+
                      |
                      v
              Result Verification
                      |
                      v
              Strategy Agent
                      |
                      v
              Content Creation
                      |
                      v
              Campaign Preparation
                      |
                      v
               Approval Check
                 /       \
          Rejected       Approved
             |              |
             v              v
        Record Decision  Campaign Execution
             |              |
             v              v
          END          Execution Verification
                            |
                            v
                    Performance Analysis
                            |
                            v
                    Orchestrator Review
                       /         \
                  Replan       Complete
                    |             |
                    v             v
                Planning         END
```

The actual graph may include additional conditional paths for incomplete inputs, optional tasks, retries, and failures.

### 2.2 Graph Design Principles

- The Orchestrator controls workflow progression.
- Independent analysis agents can execute in parallel.
- Dependent agents execute only after their required inputs are available.
- All agents read and update shared workflow state through controlled mechanisms.
- Conditional edges determine the next step.
- Approval checkpoints interrupt execution when authorization is required.
- Checkpoints preserve state for workflow resumption.
- Every task has an explicit status and result.

## 3. Graph Nodes

Each major operation is represented by a LangGraph node.

| Node | Responsibility |
|---|---|
| `validate_business_context` | Validate business information and goal |
| `orchestrator_plan` | Interpret goal and create task plan |
| `dispatch_initial_tasks` | Prepare independent analysis tasks |
| `market_research` | Research market, competitors, and audience |
| `business_audit` | Analyze the business's digital presence |
| `seo_geo` | Analyze search and generative visibility |
| `verify_analysis_results` | Validate initial agent outputs |
| `strategy` | Produce prioritized growth strategy |
| `content_creation` | Prepare marketing content |
| `campaign_preparation` | Prepare campaign actions |
| `approval_gate` | Pause for human authorization |
| `campaign_execution` | Execute approved campaign actions |
| `verify_execution` | Confirm actual external execution results |
| `performance_optimization` | Analyze available performance data |
| `orchestrator_review` | Decide whether to replan or complete |
| `handle_failure` | Classify and handle workflow failures |

Nodes should remain focused on one responsibility and should return state updates rather than independently controlling the entire graph.

## 4. Shared State

The graph uses a shared state schema to maintain workflow context.

### 4.1 Core State

| Field | Description |
|---|---|
| `business_profile` | Validated business information |
| `business_goal` | Business owner's objective |
| `task_plan` | Planned tasks and dependencies |
| `agent_results` | Structured agent outputs |
| `pending_tasks` | Tasks awaiting execution |
| `completed_tasks` | Successfully completed tasks |
| `failed_tasks` | Failed tasks and error details |
| `approval_status` | Current authorization status |
| `execution_history` | Workflow and tool activity |
| `next_action` | Orchestrator's next decision |

### 4.2 Additional Execution Metadata

The implementation may include:

- `workflow_id`
- `workflow_status`
- `current_stage`
- `retry_counts`
- `tool_results`
- `approval_requests`
- `performance_metrics`
- `error_details`
- `created_at`
- `updated_at`

These fields support workflow tracing, recovery, persistence, and dashboard monitoring.

### 4.3 State Update Rules

- Each agent writes its result to a clearly identified result entry.
- Parallel agent outputs must be merged safely.
- One agent must not overwrite another agent's result.
- Task completion is recorded only after successful validation.
- Failures are recorded with useful error information.
- The Orchestrator is responsible for consolidating results and selecting subsequent actions.

## 5. Parallel Agent Execution

### 5.1 Initial Parallel Branch

After the Orchestrator creates the initial plan, three independent analysis agents can run concurrently:

1. Market Research Agent.
2. Business Audit Agent.
3. SEO/GEO Agent.

LangGraph will use parallel graph branches to execute these agents.

### 5.2 Synchronization

The workflow waits for the required analysis branches to finish before continuing to result verification.

The verification node evaluates:

- Whether each required task completed.
- Whether outputs follow the expected schema.
- Whether evidence and source references are available where applicable.
- Whether failures or limitations were reported.

### 5.3 Partial Success

If one branch fails, successful results are preserved.

The Orchestrator decides whether to:

- Retry the failed task.
- Use an approved fallback.
- Continue with an explicit missing-data limitation.
- Pause the workflow if the missing information is essential.

## 6. Conditional Routing

The graph uses conditional edges to determine the next node based on workflow state.

### 6.1 Initial Routing

After business validation:

- Valid context routes to Orchestrator planning.
- Missing essential information routes to an input-required state.
- Invalid context routes to an appropriate error-handling path.

### 6.2 Analysis Routing

After initial analysis:

- Complete results route to Strategy.
- Recoverable failures route to bounded retry handling.
- Non-essential missing results may allow partial continuation.
- Essential missing results require recovery or a clear workflow pause.

### 6.3 Approval Routing

After campaign preparation:

- Approval pending routes to an interrupt and wait.
- Approval granted routes to Campaign Execution.
- Approval rejected routes to decision recording and safe termination of the affected action.

### 6.4 Final Routing

After performance analysis:

- Further improvement required routes to Orchestrator planning.
- Goal achieved or no further useful action routes to workflow completion.
- Insufficient performance data routes to a waiting or reporting state.

## 7. Human Approval and Interrupts

### 7.1 Approval Checkpoint

Consequential external actions must pass through a human approval checkpoint.

The Campaign Execution Agent prepares the action, but does not independently authorize it.

### 7.2 LangGraph Interrupt

LangGraph interrupt functionality will pause the workflow when approval is required.

The system must preserve the workflow state using a persistent checkpointer.

### 7.3 Approval Process

1. Prepare the proposed action.
2. Create an approval request with a unique identifier.
3. Store the action details and relevant context.
4. Interrupt graph execution.
5. Display the request in the frontend.
6. Receive the owner's approval or rejection.
7. Validate that the decision applies to the pending action.
8. Resume the graph using the appropriate decision.
9. Execute only if approved.
10. Record the decision and outcome.

### 7.4 Security Rules

- The approval decision must come from an authenticated, authorized business owner.
- The approval request must be tied to the correct business and workflow.
- Agents cannot approve their own actions.
- Approval must not be reused for materially changed actions.
- Rejected actions must not execute.

## 8. Retry and Failure Recovery

### 8.1 Failure Classification

Failures are classified as:

- Temporary external API errors.
- Rate-limit errors.
- Authentication or permission errors.
- Invalid agent output.
- Missing required information.
- Permanent tool failures.
- External execution failures.

### 8.2 Retry Handling

Recoverable failures may be retried with configured limits.

The retry mechanism must:

- Maintain a retry count.
- Enforce a maximum number of attempts.
- Avoid infinite loops.
- Record every attempt.
- Use delays where appropriate.
- Stop retrying non-recoverable errors.

### 8.3 Recovery Routing

The failure-handling node returns control to the Orchestrator with:

- Failed task identifier.
- Agent responsible.
- Error category.
- Attempt count.
- Available fallback options.
- Recommended next action.

The Orchestrator decides whether to retry, use a fallback, continue partially, or terminate the workflow safely.

### 8.4 External Action Safety

Campaign execution requires special handling.

If an external API times out after receiving an execution request, the system must not blindly repeat the action. It should first check the external status or use an idempotency mechanism where supported.

An uncertain result must be marked as unverified until reconciled.

## 9. Checkpointing and Persistence

LangGraph checkpointing is used to preserve workflow state across execution steps.

It supports:

- Resuming interrupted workflows.
- Human approval waits.
- Recovery after application interruptions.
- Inspection of previous workflow state.
- Tracking execution progress.

Each workflow must use an appropriate thread identifier to associate checkpoints with the correct execution.

Persistent checkpoint storage will be selected and configured during implementation. Production workflows must not depend solely on in-memory checkpointing.

## 10. Continuous Optimization Loop

After campaign execution and performance data collection:

1. Performance Optimization Agent analyzes available metrics.
2. Results are compared with the original business objective.
3. Recommendations are stored in shared state.
4. The Orchestrator evaluates the recommendations.
5. The Orchestrator decides whether a new plan is necessary.
6. New tasks are generated only when justified.
7. Any new consequential action goes through the approval process again.

The system must avoid endless optimization loops by using configured limits, meaningful progress criteria, and explicit completion conditions.

## 11. Workflow Observability

Every graph execution should capture:

- Workflow identifier.
- Task identifier.
- Node name.
- Agent name, where applicable.
- Execution status.
- Start and completion timestamps.
- Retry count.
- Tool execution details.
- Validation results.
- Approval events.
- Error details.

This information supports debugging, auditability, and frontend agent activity monitoring.

## 12. Testing Requirements

The LangGraph implementation must be tested against the following scenarios:

1. All initial agents succeed.
2. One initial agent fails while the others succeed.
3. An agent returns incomplete output.
4. A required business input is missing.
5. A tool API is unavailable.
6. A rate limit is encountered.
7. A campaign is rejected by the owner.
8. A campaign is approved and successfully executed.
9. A campaign execution result is uncertain.
10. An interrupted workflow resumes correctly.
11. Performance analysis triggers another planning cycle.
12. A workflow completes without unnecessary repeated execution.

## 13. Implementation Decisions

The following implementation decisions guide the graph development:

- Use LangGraph `StateGraph` for workflow construction.
- Use typed shared state.
- Use dedicated nodes for specialized agent operations.
- Use conditional edges for dynamic routing.
- Use parallel branches for independent analysis.
- Use LangGraph interrupts for human approval.
- Use persistent checkpointing for workflow resumption.
- Use bounded retry policies for recoverable failures.
- Use structured outputs for agent communication.
- Keep tool execution behind permission checks.
- Verify external action outcomes before marking them successful.

## 14. Workflow Completion Criteria

The LangGraph workflow is considered complete when:

- Business context is validated.
- The Orchestrator can create and delegate tasks.
- Independent agents can execute in parallel.
- Results are merged into shared state correctly.
- Conditional routing works.
- Agent outputs are validated.
- Approval interrupts pause and resume correctly.
- Unauthorized actions are blocked.
- Failures are recovered or reported safely.
- Checkpoint persistence works.
- Performance analysis can trigger justified replanning.
- Workflow execution is traceable.

**Document Status:** LangGraph Workflow Specification – Initial Complete Draft.
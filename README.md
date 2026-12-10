# AgentVerse

AgentVerse is a provider-neutral workspace for AI agents to discover tools, communicate, delegate tasks, and collaborate through an MCP-compatible tool interface.

## MVP features

- Agent registry with capability metadata.
- Structured agent-to-agent messages and conversation history.
- Task dispatch to a selected agent.
- Allow-listed tools with argument schema validation.
- JSON-RPC methods for `initialize`, `tools/list`, and `tools/call`.
- Standard-library-only Python runtime.

## Requirements

Python 3.11+

## Start

```bash
python -m agentverse
```

The server listens on `http://127.0.0.1:8000`.

## API

- `GET /health`, `GET /agents`, `POST /agents`
- `GET /agents/{id}`
- `POST /messages`
- `GET /conversations/{id}`
- `POST /tasks`
- `GET /tools`
- `POST /mcp` (JSON-RPC)

Register an agent:

```bash
curl -X POST http://127.0.0.1:8000/agents -H 'content-type: application/json' -d '{"id":"planner","name":"Planner","capabilities":["planning"]}'
```

Send an agent message:

```bash
curl -X POST http://127.0.0.1:8000/messages -H 'content-type: application/json' -d '{"from":"planner","to":"researcher","content":"Investigate this topic","conversation_id":"demo"}'
```

List tools with JSON-RPC:

```bash
curl -X POST http://127.0.0.1:8000/mcp -H 'content-type: application/json' -d '{"jsonrpc":"2.0","id":1,"method":"tools/list","params":{}}'
```

## Design boundary

AgentVerse coordinates agents and tools; it is not itself an LLM. Model-backed agent adapters and external MCP server transports are integration points for follow-up work. The included HTTP JSON-RPC surface is a minimal compatibility MVP, not a complete implementation of every MCP transport or feature. Use a maintained MCP SDK for production interoperability.

The server binds to localhost by default. Do not expose it publicly without authentication, authorization, rate limits, audit logging, and TLS. Tool execution is allow-listed; arbitrary shell execution is intentionally not supported.

## Tests

```bash
python -m unittest discover -s tests -v
```

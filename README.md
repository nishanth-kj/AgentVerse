# AgentVerse

AgentVerse is a workspace for visually orchestrating AI agents, model providers, MCP servers, REST APIs, and shared conversations.

## AgentVerse Studio (visual builder)

The frontend is a node-based workflow editor. Add components from the left panel, drag them onto the canvas, connect output handles to input handles, and configure the selected node in the inspector. Export the graph as JSON.

### Run the frontend

```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173`.

### Run the backend

In a second terminal, from the repository root:

```bash
python -m agentverse
```

The Vite development server proxies `/api/*` requests to the Python API on port 8000.

## Current capabilities

- Visual node canvas with AI Agent, LLM Model, MCP Server, REST API, and Conversation nodes.
- Drag, connect, select, edit, and remove nodes.
- Workflow graph export to JSON.
- Conversation preview panel.
- Model provider and MCP endpoint configuration fields in the inspector.
- Python API for agent registration, agent-to-agent messages, task records, and a minimal MCP-compatible JSON-RPC tool endpoint.

## Important implementation boundary

The visual builder is currently a workflow-design MVP. The canvas graph is local to the browser and can be exported as JSON. Model credentials are not saved or transmitted by the UI, and model nodes do not yet execute real provider calls. The conversation panel is a preview, not a live multi-model conversation runtime. The backend's MCP HTTP surface is minimal and is not a complete implementation of all MCP transports or lifecycle features.

Before enabling real execution, implement persisted workflow definitions, secure server-side secret storage, model-provider adapters, standards-compliant MCP client transports, a graph execution engine, streaming events, and per-node permission controls. Do not put provider API keys in frontend code or expose the server publicly without authentication and authorization.

## Backend API

- `GET /health`, `GET /agents`, `POST /agents`
- `GET /agents/{id}`
- `POST /messages`
- `GET /conversations/{id}`
- `POST /tasks`
- `GET /tools`
- `POST /mcp` (JSON-RPC)

## Tests

```bash
python -m unittest discover -s tests -v
```

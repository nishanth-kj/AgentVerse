import { useCallback, useMemo, useState } from "react";
import {
  ReactFlow, Background, Controls, MiniMap, addEdge, applyEdgeChanges,
  applyNodeChanges, Handle, Position, Panel,
} from "@xyflow/react";
import {
  Activity, Bot, BrainCircuit, Cable, Check, ChevronDown, CircleHelp,
  Cloud, Code2, Database, GitBranch, Globe2, MessageSquare, Play, Plus,
  Save, Search, Settings2, Sparkles, Terminal, Trash2, Workflow, X,
} from "lucide-react";

const initialNodes = [
  { id: "user", type: "agent", position: { x: 90, y: 210 }, data: { title: "User Request", subtitle: "Input · Trigger", detail: "Starting point for a workflow", status: "ready", color: "violet" } },
  { id: "planner", type: "model", position: { x: 390, y: 105 }, data: { title: "GPT-4.1", subtitle: "Model · Planner", detail: "Breaks the request into subtasks", provider: "OpenAI", model: "gpt-4.1", status: "connected", color: "blue" } },
  { id: "researcher", type: "agent", position: { x: 390, y: 345 }, data: { title: "Research Agent", subtitle: "Agent · Research", detail: "Collects context and evidence", status: "ready", color: "cyan" } },
  { id: "mcp", type: "tool", position: { x: 710, y: 345 }, data: { title: "MCP Server", subtitle: "MCP · Tools", detail: "Search, fetch and inspect resources", status: "disconnected", color: "orange" } },
  { id: "review", type: "model", position: { x: 1010, y: 210 }, data: { title: "Claude Sonnet", subtitle: "Model · Reviewer", detail: "Reviews the combined response", provider: "Anthropic", model: "claude-sonnet", status: "disconnected", color: "pink" } },
];
const initialEdges = [
  { id: "e-user-plan", source: "user", target: "planner", animated: true, label: "request" },
  { id: "e-plan-research", source: "planner", target: "researcher", animated: true, label: "delegate" },
  { id: "e-research-mcp", source: "researcher", target: "mcp", animated: true, label: "tool call" },
  { id: "e-plan-review", source: "planner", target: "review", animated: true, label: "plan" },
  { id: "e-mcp-review", source: "mcp", target: "review", animated: true, label: "context" },
];

const palette = [
  { type: "agent", title: "AI Agent", description: "Autonomous role", icon: Bot, color: "violet" },
  { type: "model", title: "LLM Model", description: "OpenAI, Anthropic…", icon: BrainCircuit, color: "blue" },
  { type: "tool", title: "MCP Server", description: "Tools and resources", icon: Cable, color: "orange" },
  { type: "api", title: "API Request", description: "REST / HTTP endpoint", icon: Globe2, color: "green" },
  { type: "chat", title: "Conversation", description: "Shared agent thread", icon: MessageSquare, color: "pink" },
];

function NodeCard({ data, selected, type }) {
  const Icon = type === "agent" ? Bot : type === "model" ? BrainCircuit : type === "tool" ? Cable : type === "api" ? Globe2 : MessageSquare;
  return <div className={`node-card node-${data.color || "blue"} ${selected ? "node-selected" : ""}`}>
    <Handle type="target" position={Position.Left} />
    <div className="node-top"><div className="node-icon"><Icon size={16} /></div><span className={`status-dot ${data.status || "ready"}`} /><span className="node-kind">{data.subtitle?.split(" · ")[0] || type}</span></div>
    <div className="node-title">{data.title}</div>
    <div className="node-subtitle">{data.detail || data.subtitle}</div>
    <div className="node-footer"><span>{data.provider || (type === "tool" ? "MCP Protocol" : type === "api" ? "HTTP" : "AgentVerse")}</span><span className="node-port-label">OUTPUT <span className="port-dot" /></span></div>
    <Handle type="source" position={Position.Right} />
  </div>;
}

const nodeTypes = {
  agent: (p) => <NodeCard {...p} type="agent" />,
  model: (p) => <NodeCard {...p} type="model" />,
  tool: (p) => <NodeCard {...p} type="tool" />,
  api: (p) => <NodeCard {...p} type="api" />,
  chat: (p) => <NodeCard {...p} type="chat" />,
};

export default function App() {
  const [nodes, setNodes] = useState(initialNodes);
  const [edges, setEdges] = useState(initialEdges);
  const [selected, setSelected] = useState("planner");
  const [activeTab, setActiveTab] = useState("canvas");
  const [runState, setRunState] = useState("idle");
  const [messages, setMessages] = useState([
    { role: "system", text: "Workflow ready. Connect nodes and configure each agent to define how work is delegated." },
    { role: "agent", name: "Planner", text: "I can break the incoming request into tasks and delegate them to the research agent." },
    { role: "agent", name: "Research Agent", text: "I can use connected MCP tools, then send the collected context to the reviewer." },
  ]);
  const [chatInput, setChatInput] = useState("");
  const [search, setSearch] = useState("");
  const selectedNode = nodes.find((node) => node.id === selected);
  const onNodesChange = useCallback((changes) => setNodes((current) => applyNodeChanges(changes, current)), []);
  const onEdgesChange = useCallback((changes) => setEdges((current) => applyEdgeChanges(changes, current)), []);
  const onConnect = useCallback((connection) => setEdges((current) => addEdge({ ...connection, animated: true, label: "message" }, current)), []);
  const addNode = (item) => {
    const id = `${item.type}-${Date.now()}`;
    const count = nodes.filter((n) => n.type === item.type).length;
    const node = { id, type: item.type, position: { x: 260 + (count % 3) * 245, y: 100 + Math.floor(count / 3) * 175 }, data: { title: item.type === "model" ? "New Model" : item.title, subtitle: item.title, detail: item.description, status: "disconnected", color: item.color } };
    setNodes((current) => [...current, node]);
    setSelected(id);
  };
  const updateSelected = (key, value) => setNodes((current) => current.map((node) => node.id === selected ? { ...node, data: { ...node.data, [key]: value } } : node));
  const removeSelected = () => { setNodes((current) => current.filter((node) => node.id !== selected)); setEdges((current) => current.filter((edge) => edge.source !== selected && edge.target !== selected)); setSelected(""); };
  const saveFlow = () => {
    const blob = new Blob([JSON.stringify({ name: "AgentVerse workflow", nodes, edges }, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob); const a = document.createElement("a"); a.href = url; a.download = "agentverse-workflow.json"; a.click(); URL.revokeObjectURL(url);
  };
  const runFlow = async () => {
    setRunState("running");
    setMessages((current) => [...current, { role: "system", text: "Workflow run requested. The canvas is a visual orchestration draft; connect model and MCP credentials before enabling live execution." }]);
    try {
      const response = await fetch("/api/health");
      if (response.ok) setMessages((current) => [...current, { role: "system", text: "AgentVerse backend is reachable. Live model execution is not configured in this MVP." }]);
      else throw new Error("Backend not reachable");
    } catch {
      setMessages((current) => [...current, { role: "system", text: "Backend is offline. Start the Python API on port 8000 to connect this studio." }]);
    } finally { setRunState("idle"); setActiveTab("chat"); }
  };
  const sendChat = () => {
    if (!chatInput.trim()) return;
    setMessages((current) => [...current, { role: "user", text: chatInput.trim() }]);
    setChatInput("");
  };
  const filteredPalette = useMemo(() => palette.filter((item) => item.title.toLowerCase().includes(search.toLowerCase())), [search]);

  return <div className="app-shell">
    <header className="topbar">
      <div className="brand"><div className="brand-mark"><Workflow size={19} /></div><span>agent<span className="brand-accent">verse</span></span><span className="studio-tag">STUDIO</span></div>
      <div className="top-center"><span className="live-indicator" /> Untitled workflow <ChevronDown size={14} /></div>
      <div className="top-actions"><span className="saved-label"><Check size={13} /> All changes saved locally</span><button className="btn btn-quiet" onClick={saveFlow}><Save size={15} /> Export</button><button className="btn btn-run" onClick={runFlow} disabled={runState === "running"}><Play size={14} fill="currentColor" /> {runState === "running" ? "Checking…" : "Run workflow"}</button></div>
    </header>
    <div className="workspace">
      <aside className="leftbar">
        <div className="side-heading">BUILD</div>
        <button className="side-link active"><Workflow size={16} /> Workflow canvas</button>
        <button className="side-link" onClick={() => setActiveTab("chat")}><MessageSquare size={16} /> Conversations <span className="side-count">3</span></button>
        <button className="side-link" onClick={() => setActiveTab("connections")}><Cable size={16} /> Connections</button>
        <div className="side-divider" />
        <div className="palette-head"><span className="side-heading">COMPONENTS</span><span className="tiny-count">05</span></div>
        <div className="palette-search"><Search size={14} /><input placeholder="Find a component" value={search} onChange={(e) => setSearch(e.target.value)} /></div>
        <div className="palette-list">{filteredPalette.map((item) => { const Icon = item.icon; return <button className="palette-item" key={item.type} onClick={() => addNode(item)}><span className={`palette-icon ${item.color}`}><Icon size={16} /></span><span className="palette-copy"><strong>{item.title}</strong><small>{item.description}</small></span><Plus size={14} className="palette-plus" /></button>; })}</div>
        <div className="side-bottom"><div className="help-card"><div className="help-icon"><CircleHelp size={16} /></div><div><strong>Need a hand?</strong><small>Learn how agent flows work</small></div></div><div className="user-row"><div className="avatar">N</div><div><strong>Workspace</strong><small>Local environment</small></div><Settings2 size={16} /></div></div>
      </aside>
      <main className="main-area">
        <div className="canvas-toolbar"><div className="breadcrumb">Workflows <span>/</span> <strong>Untitled workflow</strong></div><div className="canvas-tabs"><button className={activeTab === "canvas" ? "tab active" : "tab"} onClick={() => setActiveTab("canvas")}>Canvas</button><button className={activeTab === "chat" ? "tab active" : "tab"} onClick={() => setActiveTab("chat")}>Conversation</button><button className={activeTab === "connections" ? "tab active" : "tab"} onClick={() => setActiveTab("connections")}>Connections</button></div><div className="zoom-label"><Activity size={14} /> Draft</div></div>
        {activeTab === "canvas" && <div className="canvas-wrap">
          <div className="canvas-hint"><Sparkles size={14} /> Drag nodes, connect handles, and define how agents hand off context.</div>
          <ReactFlow nodes={nodes} edges={edges} nodeTypes={nodeTypes} onNodesChange={onNodesChange} onEdgesChange={onEdgesChange} onConnect={onConnect} onNodeClick={(_, node) => setSelected(node.id)} onPaneClick={() => setSelected("")} fitView fitViewOptions={{ padding: 0.24 }} minZoom={0.25} maxZoom={1.6} defaultEdgeOptions={{ style: { stroke: "#6876a0", strokeWidth: 1.5 }, labelStyle: { fill: "#aeb8d1", fontSize: 10 }, labelBgStyle: { fill: "#151b2a", fillOpacity: 1 } }}>
            <Background color="#252c40" gap={22} size={1} /><Controls position="bottom-left" /><MiniMap position="bottom-right" nodeColor={(node) => ({ agent: "#8171e8", model: "#4f8ce8", tool: "#df9b54", api: "#52b98c", chat: "#d675a4" }[node.type] || "#777")} maskColor="rgba(7,10,17,.7)" />
            <Panel position="top-right"><div className="canvas-actions"><button onClick={() => { setNodes(initialNodes); setEdges(initialEdges); }}><Activity size={13} /> Reset example</button><button onClick={saveFlow}><Save size={13} /> Export JSON</button></div></Panel>
          </ReactFlow>
        </div>}
        {activeTab === "chat" && <section className="conversation-view"><div className="conversation-header"><div><span className="eyebrow">SHARED THREAD</span><h2>Agent conversation</h2><p>Messages and handoffs across the workflow.</p></div><span className="thread-pill"><span className="live-indicator" /> Local preview</span></div><div className="message-list">{messages.map((m, i) => <div className={`message-row ${m.role}`} key={i}><div className="message-avatar">{m.role === "user" ? "N" : m.role === "system" ? <Activity size={14} /> : <Bot size={15} />}</div><div className="message-content"><div className="message-meta">{m.name || (m.role === "user" ? "You" : m.role === "system" ? "System" : "AgentVerse")} <span>{m.role === "system" ? "EVENT" : "JUST NOW"}</span></div><p>{m.text}</p></div></div>)}</div><div className="chat-compose"><input value={chatInput} onChange={(e) => setChatInput(e.target.value)} onKeyDown={(e) => e.key === "Enter" && sendChat()} placeholder="Send a message to the workflow…" /><button onClick={sendChat}><Play size={14} fill="currentColor" /></button></div></section>}
        {activeTab === "connections" && <section className="connections-view"><div className="conversation-header"><div><span className="eyebrow">INTEGRATIONS</span><h2>Model & MCP connections</h2><p>Configure providers and MCP endpoints before live execution.</p></div></div><div className="connection-grid"><div className="connection-card"><div className="connection-logo openai"><BrainCircuit size={20} /></div><div><strong>OpenAI</strong><small>Model provider · API key required</small></div><span className="connection-state">Not configured</span><button onClick={() => setSelected("planner")}>Configure node</button></div><div className="connection-card"><div className="connection-logo anthropic"><Sparkles size={20} /></div><div><strong>Anthropic</strong><small>Model provider · API key required</small></div><span className="connection-state">Not configured</span><button onClick={() => setSelected("review")}>Configure node</button></div><div className="connection-card"><div className="connection-logo mcp-logo"><Cable size={20} /></div><div><strong>MCP servers</strong><small>External tools and resources</small></div><span className="connection-state">No server connected</span><button onClick={() => setSelected("mcp")}>Configure node</button></div><div className="connection-card"><div className="connection-logo api-logo"><Globe2 size={20} /></div><div><strong>REST APIs</strong><small>HTTP endpoints and webhooks</small></div><span className="connection-state">Available in canvas</span><button onClick={() => addNode(palette[3])}>Add API node</button></div></div></section>}
        <footer className="statusbar"><span><span className="status-dot ready" /> Canvas ready</span><span>{nodes.length} nodes</span><span>{edges.length} connections</span><span className="status-right">AgentVerse Studio · MVP</span></footer>
      </main>
      <aside className="rightbar">
        <div className="inspector-head"><div><span className="eyebrow">CONFIGURATION</span><h3>Node inspector</h3></div><Settings2 size={17} /></div>
        {selectedNode ? <div className="inspector-content">
          <div className="inspector-node-icon"><BrainCircuit size={20} /><span>{selectedNode.data.subtitle?.split(" · ")[0] || selectedNode.type}</span></div>
          <label>Node name</label><input value={selectedNode.data.title || ""} onChange={(e) => updateSelected("title", e.target.value)} />
          <label>Description</label><textarea value={selectedNode.data.detail || ""} onChange={(e) => updateSelected("detail", e.target.value)} rows={3} />
          {selectedNode.type === "model" && <><div className="form-divider" /><div className="field-label">MODEL PROVIDER</div><select value={selectedNode.data.provider || "OpenAI"} onChange={(e) => updateSelected("provider", e.target.value)}><option>OpenAI</option><option>Anthropic</option><option>Google</option><option>OpenRouter</option><option>Ollama / Local</option><option>Custom OpenAI-compatible</option></select><label>Model ID</label><input value={selectedNode.data.model || ""} onChange={(e) => updateSelected("model", e.target.value)} placeholder="e.g. gpt-4.1" /><label>API key reference</label><input placeholder="Configure securely in backend" type="password" disabled /><small className="field-note">Secrets are not stored in this browser prototype.</small></>}
          {selectedNode.type === "tool" && <><div className="form-divider" /><label>MCP server URL</label><input placeholder="http://localhost:3001/mcp" /><label>Transport</label><select><option>Streamable HTTP</option><option>stdio (backend adapter)</option></select><label>Allowed tools</label><input placeholder="Search tools after connecting" /></>}
          {selectedNode.type === "api" && <><div className="form-divider" /><label>HTTP method</label><select><option>GET</option><option>POST</option><option>PUT</option><option>PATCH</option><option>DELETE</option></select><label>Endpoint URL</label><input placeholder="https://api.example.com/v1/…" /></>}
          <div className="form-divider" /><div className="inspector-section-title">CONNECTIONS <span>{edges.filter((e) => e.source === selectedNode.id || e.target === selectedNode.id).length}</span></div><p className="inspector-help">Connect the node handles on the canvas to define message flow and handoffs.</p>
          <button className="delete-node" onClick={removeSelected}><Trash2 size={14} /> Remove node</button>
        </div> : <div className="empty-inspector"><div><Code2 size={23} /></div><strong>Select a node</strong><p>Choose a component on the canvas to configure its role, model, tools and connections.</p></div>}
        <div className="inspector-bottom"><div className="security-note"><Database size={15} /><span><strong>Local-first workspace</strong><small>Workflow changes stay in this browser until exported.</small></span></div></div>
      </aside>
    </div>
  </div>;
}
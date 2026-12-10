import json
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from typing import Any
from urllib.parse import urlparse

from .core import AgentVerse
from .models import Agent


def create_app() -> tuple[AgentVerse, type[BaseHTTPRequestHandler]]:
    core = AgentVerse()

    def list_agents_tool() -> dict[str, Any]:
        return {"agents": core.list_agents()}

    def send_message_tool(sender_id: str, recipient_id: str, content: str,
                          conversation_id: str = "default") -> dict[str, Any]:
        return core.send_message(sender_id, recipient_id, content, conversation_id).to_dict()

    core.register_tool("agents_list", list_agents_tool, "List registered agents",
                       {"type": "object", "properties": {}, "additionalProperties": False})
    core.register_tool("agent_message", send_message_tool, "Send a message between agents", {
        "type": "object",
        "properties": {
            "sender_id": {"type": "string"}, "recipient_id": {"type": "string"},
            "content": {"type": "string"}, "conversation_id": {"type": "string"},
        },
        "required": ["sender_id", "recipient_id", "content"],
        "additionalProperties": False,
    })

    class Handler(BaseHTTPRequestHandler):
        server_version = "AgentVerse/0.1"

        def _send(self, status: int, payload: Any) -> None:
            body = json.dumps(payload, default=str).encode()
            self.send_response(status)
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.send_header("Content-Length", str(len(body)))
            self.send_header("X-Content-Type-Options", "nosniff")
            self.end_headers()
            self.wfile.write(body)

        def _body(self) -> dict[str, Any]:
            try:
                length = int(self.headers.get("Content-Length", "0"))
            except ValueError as exc:
                raise ValueError("Invalid Content-Length") from exc
            if length > 1_000_000:
                raise ValueError("Request body exceeds 1 MB")
            value = json.loads(self.rfile.read(length)) if length else {}
            if not isinstance(value, dict):
                raise ValueError("Request body must be a JSON object")
            return value

        def do_GET(self) -> None:
            path = urlparse(self.path).path.rstrip("/") or "/"
            if path == "/health":
                return self._send(200, {"status": "ok", "service": "AgentVerse"})
            if path == "/agents":
                return self._send(200, {"agents": core.list_agents()})
            if path == "/tools":
                return self._send(200, {"tools": core.list_tools()})
            if path.startswith("/agents/"):
                agent = core.agents.get(path.split("/", 2)[2])
                return self._send(200, agent.to_dict()) if agent else self._send(404, {"error": "Agent not found"})
            if path.startswith("/conversations/"):
                return self._send(200, {"messages": core.conversation(path.split("/", 2)[2])})
            return self._send(404, {"error": "Not found"})

        def do_POST(self) -> None:
            path = urlparse(self.path).path.rstrip("/")
            try:
                data = self._body()
                if path == "/agents":
                    agent = Agent(_required(data, "id"), _required(data, "name"),
                                  str(data.get("description", "")),
                                  _string_list(data.get("capabilities", []), "capabilities"),
                                  _object(data.get("metadata", {}), "metadata"))
                    core.register_agent(agent)
                    return self._send(201, agent.to_dict())
                if path == "/messages":
                    message = core.send_message(
                        _required(data, "from"), _required(data, "to"), _required(data, "content"),
                        str(data.get("conversation_id", "default")),
                        _object(data.get("metadata", {}), "metadata"))
                    return self._send(201, message.to_dict())
                if path == "/tasks":
                    task = core.dispatch_task(_required(data, "agent_id"), _required(data, "prompt"))
                    return self._send(202, task.to_dict())
                if path == "/mcp":
                    return self._mcp(data)
                return self._send(404, {"error": "Not found"})
            except (ValueError, KeyError, TypeError, json.JSONDecodeError) as exc:
                return self._send(400, {"error": str(exc)})

        def _mcp(self, request: dict[str, Any]) -> None:
            request_id = request.get("id")
            def error(code: int, message: str) -> None:
                self._send(200, {"jsonrpc": "2.0", "id": request_id,
                                 "error": {"code": code, "message": message}})
            if request.get("jsonrpc") != "2.0" or not isinstance(request.get("method"), str):
                return error(-32600, "Invalid JSON-RPC request")
            params = request.get("params") or {}
            if not isinstance(params, dict):
                return error(-32602, "params must be an object")
            method = request["method"]
            if method == "initialize":
                return self._send(200, {"jsonrpc": "2.0", "id": request_id, "result": {
                    "protocolVersion": "2024-11-05", "capabilities": {"tools": {}},
                    "serverInfo": {"name": "AgentVerse", "version": "0.1.0"}}})
            if method == "tools/list":
                return self._send(200, {"jsonrpc": "2.0", "id": request_id,
                                        "result": {"tools": core.list_tools()}})
            if method == "tools/call":
                try:
                    result = core.call_tool(params.get("name"), params.get("arguments", {}))
                    response = {"content": [{"type": "text", "text": json.dumps(result, default=str)}],
                                "isError": False}
                except (KeyError, ValueError, TypeError) as exc:
                    response = {"content": [{"type": "text", "text": str(exc)}], "isError": True}
                return self._send(200, {"jsonrpc": "2.0", "id": request_id, "result": response})
            return error(-32601, f"Method not found: {method}")

        def log_message(self, fmt: str, *args: Any) -> None:
            return

    return core, Handler


def _required(data: dict[str, Any], key: str) -> str:
    value = data.get(key)
    if not isinstance(value, str) or not value.strip():
        raise ValueError(f"'{key}' must be a non-empty string")
    return value.strip()


def _string_list(value: Any, field: str) -> list[str]:
    if not isinstance(value, list) or not all(isinstance(item, str) for item in value):
        raise ValueError(f"'{field}' must be a list of strings")
    return value


def _object(value: Any, field: str) -> dict[str, Any]:
    if not isinstance(value, dict):
        raise ValueError(f"'{field}' must be an object")
    return value


def serve(host: str = "127.0.0.1", port: int = 8000) -> None:
    _, handler = create_app()
    server = ThreadingHTTPServer((host, port), handler)
    print(f"AgentVerse listening on http://{host}:{port}")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nStopping AgentVerse")
    finally:
        server.server_close()

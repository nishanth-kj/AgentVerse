from collections import defaultdict
from threading import RLock
from typing import Any, Callable
from uuid import uuid4

from .models import Agent, Message, Task, utc_now


class AgentVerse:
    """Thread-safe in-memory coordination runtime."""

    def __init__(self) -> None:
        self._lock = RLock()
        self.agents: dict[str, Agent] = {}
        self.messages: dict[str, list[Message]] = defaultdict(list)
        self.tasks: dict[str, Task] = {}
        self.tools: dict[str, tuple[Callable[..., Any], dict[str, Any]]] = {}

    def register_agent(self, agent: Agent) -> Agent:
        with self._lock:
            if agent.id in self.agents:
                raise ValueError(f"Agent '{agent.id}' is already registered")
            self.agents[agent.id] = agent
        return agent

    def get_agent(self, agent_id: str) -> Agent:
        with self._lock:
            agent = self.agents.get(agent_id)
        if agent is None:
            raise KeyError(f"Unknown agent '{agent_id}'")
        return agent

    def list_agents(self) -> list[dict[str, Any]]:
        with self._lock:
            return [agent.to_dict() for agent in self.agents.values()]

    def send_message(self, sender_id: str, recipient_id: str, content: str,
                     conversation_id: str = "default",
                     metadata: dict[str, Any] | None = None) -> Message:
        self.get_agent(sender_id)
        self.get_agent(recipient_id)
        if not content.strip():
            raise ValueError("Message content cannot be empty")
        message = Message.create(conversation_id, sender_id, recipient_id, content, metadata)
        with self._lock:
            self.messages[conversation_id].append(message)
        return message

    def conversation(self, conversation_id: str) -> list[dict[str, Any]]:
        with self._lock:
            return [message.to_dict() for message in self.messages.get(conversation_id, [])]

    def register_tool(self, name: str, handler: Callable[..., Any],
                      description: str = "",
                      input_schema: dict[str, Any] | None = None) -> None:
        if not name or not callable(handler):
            raise ValueError("A tool name and callable handler are required")
        schema = input_schema or {"type": "object", "properties": {}}
        with self._lock:
            if name in self.tools:
                raise ValueError(f"Tool '{name}' is already registered")
            self.tools[name] = (handler, {"name": name, "description": description, "inputSchema": schema})

    def list_tools(self) -> list[dict[str, Any]]:
        with self._lock:
            return [metadata.copy() for _, metadata in self.tools.values()]

    def call_tool(self, name: str, arguments: dict[str, Any]) -> Any:
        with self._lock:
            registered = self.tools.get(name)
        if registered is None:
            raise KeyError(f"Unknown tool '{name}'")
        handler, metadata = registered
        validate_arguments(arguments, metadata["inputSchema"])
        return handler(**arguments)

    def dispatch_task(self, agent_id: str, prompt: str,
                      handler: Callable[[Agent, str], Any] | None = None) -> Task:
        agent = self.get_agent(agent_id)
        if not prompt.strip():
            raise ValueError("Task prompt cannot be empty")
        task = Task(str(uuid4()), agent_id, prompt)
        with self._lock:
            self.tasks[task.id] = task
        if handler:
            try:
                task.result = handler(agent, prompt)
                task.status = "completed"
            except Exception as exc:
                task.status, task.error = "failed", str(exc)
            task.completed_at = utc_now()
        return task


def validate_arguments(arguments: dict[str, Any], schema: dict[str, Any]) -> None:
    if not isinstance(arguments, dict):
        raise ValueError("Tool arguments must be an object")
    missing = [key for key in schema.get("required", []) if key not in arguments]
    if missing:
        raise ValueError(f"Missing required arguments: {', '.join(missing)}")
    properties = schema.get("properties", {})
    if schema.get("additionalProperties") is False:
        unknown = set(arguments) - set(properties)
        if unknown:
            raise ValueError(f"Unknown arguments: {', '.join(sorted(unknown))}")
    validators = {
        "string": lambda x: isinstance(x, str),
        "integer": lambda x: isinstance(x, int) and not isinstance(x, bool),
        "number": lambda x: isinstance(x, (int, float)) and not isinstance(x, bool),
        "boolean": lambda x: isinstance(x, bool),
        "object": lambda x: isinstance(x, dict),
        "array": lambda x: isinstance(x, list),
    }
    for key, value in arguments.items():
        expected = properties.get(key, {}).get("type")
        validator = validators.get(expected)
        if validator and not validator(value):
            raise ValueError(f"Argument '{key}' must be {expected}")

import unittest
from agentverse.core import AgentVerse
from agentverse.models import Agent


class AgentVerseTests(unittest.TestCase):
    def setUp(self):
        self.runtime = AgentVerse()
        self.runtime.register_agent(Agent("planner", "Planner", capabilities=["planning"]))
        self.runtime.register_agent(Agent("researcher", "Researcher", capabilities=["research"]))

    def test_duplicate_agent_rejected(self):
        with self.assertRaises(ValueError):
            self.runtime.register_agent(Agent("planner", "Duplicate"))

    def test_agent_message_and_history(self):
        msg = self.runtime.send_message("planner", "researcher", "Investigate", "thread-1")
        self.assertEqual(msg.content, "Investigate")
        self.assertEqual(len(self.runtime.conversation("thread-1")), 1)

    def test_unknown_agent_and_blank_message_rejected(self):
        with self.assertRaises(KeyError):
            self.runtime.send_message("unknown", "researcher", "Hi")
        with self.assertRaises(ValueError):
            self.runtime.send_message("planner", "researcher", " ")

    def test_tool_schema_validation(self):
        self.runtime.register_tool("greet", lambda name: f"Hello {name}", input_schema={
            "type": "object", "properties": {"name": {"type": "string"}},
            "required": ["name"], "additionalProperties": False})
        self.assertEqual(self.runtime.call_tool("greet", {"name": "Ada"}), "Hello Ada")
        with self.assertRaises(ValueError):
            self.runtime.call_tool("greet", {})
        with self.assertRaises(ValueError):
            self.runtime.call_tool("greet", {"name": 7})

    def test_task_dispatch(self):
        task = self.runtime.dispatch_task("planner", "Create a plan")
        self.assertEqual(task.status, "queued")
        done = self.runtime.dispatch_task("planner", "answer", lambda agent, prompt: prompt.upper())
        self.assertEqual(done.status, "completed")
        self.assertEqual(done.result, "ANSWER")


if __name__ == "__main__":
    unittest.main()

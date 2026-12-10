import os
from .server import serve

if __name__ == "__main__":
    serve(os.getenv("AGENTVERSE_HOST", "127.0.0.1"), int(os.getenv("AGENTVERSE_PORT", "8000")))

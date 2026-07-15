from app.policy.engine import PolicyEngine


class SecurityAgent:
    name = "security-agent"

    def __init__(self, policy_engine: PolicyEngine):
        self.policy_engine = policy_engine

    def evaluate_tool(self, action_id: str, tool_name: str, risk_level: str):
        return self.policy_engine.evaluate(action_id=action_id, tool_name=tool_name, risk_level=risk_level)

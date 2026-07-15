from app.policy.rules import POLICY_RULES
from app.policy.schemas import PolicyDecision


class PolicyEngine:
    def evaluate(self, action_id: str, tool_name: str, risk_level: str) -> PolicyDecision:
        rule = POLICY_RULES.get(risk_level, POLICY_RULES["high_risk"])
        return PolicyDecision(
            action_id=action_id,
            tool_name=tool_name,
            risk_level=risk_level,
            decision=rule["decision"],
            reason=rule["reason"],
            required_approval=rule["required_approval"],
        )

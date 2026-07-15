POLICY_RULES = {
    "safe_read": {
        "decision": "allowed",
        "required_approval": False,
        "reason": "Safe read-only tool call. No external state is modified.",
    },
    "sensitive_read": {
        "decision": "allowed_logged",
        "required_approval": False,
        "reason": "Sensitive read action is allowed for the demo but must be logged.",
    },
    "draft_write": {
        "decision": "allowed_logged",
        "required_approval": False,
        "reason": "Draft write creates local proposal content only and is logged.",
    },
    "write_action": {
        "decision": "requires_approval",
        "required_approval": True,
        "reason": "Creating a YouTrack issue modifies an external project management system.",
    },
    "high_risk": {
        "decision": "blocked",
        "required_approval": True,
        "reason": "High-risk tool execution is blocked in the MVP unless future admin controls allow it.",
    },
}

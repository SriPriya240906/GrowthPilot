"""
Test basic LLM functionality to verify ollama is working.
"""
import sys
import os
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from app.llm.structured import invoke_structured_agent


def test_simple_llm_call():
    """Test a simple LLM call without web research."""
    
    print("\nTesting basic LLM call...")
    
    response = invoke_structured_agent(
        agent_name="business_audit",  # Use a simpler agent
        task="Audit a coffee shop's business profile completeness.",
        context={
            "business_context": {
                "name": "Test Coffee",
                "description": "A coffee shop",
                "city": "Boston",
            },
            "business_goal": {
                "goal": "Increase sales"
            }
        },
        expected_outputs=["Findings", "Recommendations"]
    )
    
    print(f"Status: {response.status}")
    print(f"Summary: {response.summary[:100]}...")
    print(f"Findings count: {len(response.findings)}")
    print(f"Outputs count: {len(response.outputs)}")
    
    return response.status == "completed" and (len(response.findings) > 0 or len(response.outputs) > 0)


if __name__ == "__main__":
    success = test_simple_llm_call()
    print(f"\nResult: {'PASS' if success else 'FAIL'}")
    sys.exit(0 if success else 1)

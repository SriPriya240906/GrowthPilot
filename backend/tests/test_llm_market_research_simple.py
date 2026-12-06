"""
Test market research LLM with simple context.
"""
import sys
import os
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from app.llm.structured import invoke_structured_agent


def test_market_research_llm():
    """Test market research LLM with simple web research context."""
    
    print("\nTesting market research LLM...")
    
    # Simple web research context
    context = {
        "business_context": {
            "name": "FreshBite Cafe",
            "city": "Coimbatore",
            "state": "Tamil Nadu",
            "country": "India",
        },
        "business_goal": {
            "goal": "Increase weekday dinner reservations by 25% within 90 days",
        },
        "web_research": {
            "status": "completed",
            "sources": [
                {
                    "url": "https://example.com/trends",
                    "title": "Restaurant Market Trends",
                    "markdown_content": "Premium casual dining segment growing 22% annually. Weekday dinner preferences changing. Farm-to-table restaurants see higher customer retention."
                },
                {
                    "url": "https://example.com/local",
                    "title": "Coimbatore Local Market",
                    "markdown_content": "Coimbatore dining scene expanding. Working professionals seeking premium experiences. Reservation-based dining growing."
                }
            ]
        }
    }
    
    response = invoke_structured_agent(
        agent_name="market_research",
        task="Analyze market trends for FreshBite Cafe's weekday dinner growth goal.",
        context=context,
        expected_outputs=["Market trends", "Local opportunities", "Dining preferences"]
    )
    
    print(f"Status: {response.status}")
    print(f"Summary: {response.summary[:150]}...")
    print(f"Findings count: {len(response.findings)}")
    for i, f in enumerate(response.findings[:3], 1):
        print(f"  {i}. {f.title} ({f.evidence_type})")
    print(f"Outputs count: {len(response.outputs)}")
    for i, o in enumerate(response.outputs[:2], 1):
        print(f"  {i}. {o[:60]}...")
    
    success = response.status == "completed" and len(response.findings) > 0
    return success


if __name__ == "__main__":
    success = test_market_research_llm()
    print(f"\nResult: {'PASS' if success else 'FAIL'}")
    sys.exit(0 if success else 1)

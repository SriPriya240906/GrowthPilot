"""
Test optimized JSON formatting for market research LLM without calling Olostep.
"""
import sys
import os
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from unittest.mock import patch
from app.llm.structured import invoke_structured_agent


MOCK_RESEARCH_DATA = {
    "status": "completed",
    "query": "specialty cafe market trends",
    "sources": [
        {
            "url": "https://example.com/trends-1",
            "title": "Market Trends 1",
            "description": "Article about market trends",
            "markdown_content": "X" * 1000,
        },
        {
            "url": "https://example.com/trends-2",
            "title": "Market Trends 2",
            "description": "Article about market trends",
            "markdown_content": "Y" * 1000,
        },
        {
            "url": "https://example.com/trends-3",
            "title": "Market Trends 3",
            "description": "Article about market trends",
            "markdown_content": "Z" * 1000,
        },
    ]
}


def test_optimized_format():
    """Test that optimized formatting works with multiple sources."""
    
    business_profile = {
        "name": "FreshBite Cafe",
        "city": "Coimbatore",
        "state": "Tamil Nadu",
        "country": "India",
    }
    
    business_goal = {
        "goal": "Increase weekday dinner reservations",
    }
    
    context = {
        "business_context": business_profile,
        "business_goal": business_goal,
        "web_research": MOCK_RESEARCH_DATA,
    }
    
    task = "Analyze market trends and produce findings."
    
    print("Testing optimized LLM format with 3 sources...")
    response = invoke_structured_agent(
        agent_name="market_research",
        task=task,
        context=context,
    )
    
    print(f"Status: {response.status}")
    print(f"Findings: {len(response.findings)}")
    for f in response.findings[:3]:
        print(f"  - {f.title} ({f.evidence_type})")
    
    return response.status == "completed" and len(response.findings) > 0


if __name__ == "__main__":
    try:
        success = test_optimized_format()
        print(f"\nResult: {'PASS' if success else 'FAIL'}")
        sys.exit(0 if success else 1)
    except Exception as e:
        print(f"\nError: {type(e).__name__}: {e}")
        import traceback
        traceback.print_exc()
        sys.exit(1)

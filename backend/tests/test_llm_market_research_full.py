"""
Test market research LLM with real Olostep data to debug.
"""
import sys
import os
import json
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from app.llm.structured import invoke_structured_agent
from app.agents.specialists import collect_market_research


def test_market_research_with_real_olostep():
    """Test market research LLM with actual Olostep data."""
    
    print("\nTesting market research LLM with REAL Olostep data...")
    
    # Get real Olostep data
    business_profile = {
        "id": "freshbite-cafe-001",
        "name": "FreshBite Cafe",
        "description": "Fine dining cafe with focus on seasonal ingredients",
        "business_category": "Restaurant",
        "business_type": "Cafe/Casual Dining",
        "city": "Coimbatore",
        "state": "Tamil Nadu",
        "country": "India",
        "website_url": "https://freshbite.example",
        "social_profiles": {"instagram": "@freshbitecafe"},
        "products_services": [{"name": "Dinner Menu"}],
        "target_audience": {"segment": "working professionals, couples"},
        "unique_selling_points": ["Farm-to-table ingredients", "Seasonal menus"],
        "competitor_names": ["The Dining Room", "Spice Garden"],
        "preferred_language": "en",
        "brand_voice": "Upscale, seasonal, locally-focused",
    }
    
    business_goal = {
        "goal": "Increase weekday dinner reservations by 25% within 90 days",
        "focus_areas": ["Local dining trends", "Weekday promotions"],
        "timeframe": "90 days",
        "monthly_budget": 15000,
        "currency": "INR",
        "notes": "Target working professionals for dinner service",
    }
    
    print("Collecting real Olostep data...")
    research = collect_market_research(business_profile, business_goal)
    
    print(f"Olostep status: {research['status']}")
    print(f"Sources: {len(research.get('sources', []))}")
    print(f"Credits consumed: {research.get('credits_consumed')}")
    
    # Check data sizes
    for i, source in enumerate(research.get('sources', []), 1):
        content_len = len(source.get('markdown_content', ''))
        print(f"  Source {i}: {content_len} chars")
    
    total_content_len = sum(len(s.get('markdown_content', '')) for s in research.get('sources', []))
    print(f"Total content: {total_content_len} chars\n")
    
    context = {
        "business_context": business_profile,
        "business_goal": business_goal,
        "web_research": research,
    }
    
    print("Calling LLM with real Olostep data...")
    print(f"Context size: {len(json.dumps(context, indent=2, default=str))} chars\n")
    
    task = """ROLE — MARKET RESEARCH AGENT:
- Independently research industry/market trends, target audience behaviour, competitors (only when context/evidence exists), competitor positioning/content strategies, opportunities, threats, and traceable statistics.
- Produce research findings in THREE categories:
  (1) VERIFIED findings: direct quotes from retrieved sources with exact evidence_excerpt (source URL must be in web_research)
  (2) ASSUMPTION findings: plausible inferences about market/audience/trends that are substantive but lack direct proof
  (3) RECOMMENDATION findings: actionable market research insights or next-steps for the business
- ALL findings must have substantive detail and clear reasoning.
- Produce at least 3-5 findings total (mix of verified, assumptions, and recommendations).
- Produce research deliverables in 'outputs': trend summaries, competitor positioning, audience insights, local opportunities.
- Distinguish external benchmarks from business-specific facts. Never invent competitors or mark unverified claims 'verified'.
- Leave content_drafts empty, campaign_plan null, performance_report null."""
    
    response = invoke_structured_agent(
        agent_name="market_research",
        task=task,
        context=context,
        expected_outputs=["Findings", "Sources", "Outputs"]
    )
    
    print(f"Status: {response.status}")
    if response.validation_status:
        print(f"Validation status: {response.validation_status}")
    if response.validation_errors:
        print(f"Validation errors: {response.validation_errors}")
    if response.errors:
        print(f"LLM errors: {response.errors}")
    print(f"\nSummary (first 150 chars): {response.summary[:150]}...")
    print(f"Findings count: {len(response.findings)}")
    for i, f in enumerate(response.findings[:3], 1):
        print(f"  {i}. {f.title} ({f.evidence_type})")
    print(f"Outputs count: {len(response.outputs)}")
    for i, o in enumerate(response.outputs[:2], 1):
        print(f"  {i}. {o[:60]}...")
    
    success = response.status == "completed" and len(response.findings) > 0
    return success


if __name__ == "__main__":
    success = test_market_research_with_real_olostep()
    print(f"\nResult: {'PASS' if success else 'FAIL'}")
    sys.exit(0 if success else 1)

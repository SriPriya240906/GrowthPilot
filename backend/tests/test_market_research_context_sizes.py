"""
Diagnostic test to identify exact context size / structure that causes LLM failure.
Reuses previously retrieved Olostep data (no new credits spent).
"""
import sys
import os
import json
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from app.llm.structured import invoke_structured_agent
from app.agents.specialists import collect_market_research


def test_context_sizes():
    """Test market research with progressively larger contexts."""
    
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
    
    # Collect real research once
    print("\n[STEP 1] Collecting Olostep data once (no new credits)...")
    research = collect_market_research(business_profile, business_goal)
    sources = research.get('sources', [])
    print(f"Retrieved: {len(sources)} sources")
    
    for i, s in enumerate(sources, 1):
        print(f"  {i}. {len(s.get('markdown_content', ''))} chars: {s.get('title')[:50]}")
    
    task = """ROLE — MARKET RESEARCH AGENT:
Extract and synthesize 3-5 substantive findings from web_research sources.
Categorize as VERIFIED (direct quote from source), ASSUMPTION (plausible inference), or RECOMMENDATION (actionable insight).
Populate findings with title, detail, evidence_type, source, and evidence_excerpt.
Produce outputs: trend summaries, audience insights, local opportunities.
Never invent competitors or mark unverified claims verified."""
    
    # Test 1: Business context only (baseline)
    print("\n[TEST 1] Business context only (no web research)...")
    context1 = {
        "business_context": business_profile,
        "business_goal": business_goal,
    }
    response1 = invoke_structured_agent(
        agent_name="market_research",
        task=task,
        context=context1,
    )
    print(f"  Status: {response1.status}")
    print(f"  Findings: {len(response1.findings)}")
    success1 = response1.status == "completed" and len(response1.findings) > 0
    print(f"  Result: {'PASS' if success1 else 'FAIL'}")
    
    # Test 2: Business context + single source
    print("\n[TEST 2] Business context + 1 source...")
    research_1source = {
        "status": "completed",
        "sources": sources[:1],
        "query": research['query'],
    }
    context2 = {
        "business_context": business_profile,
        "business_goal": business_goal,
        "web_research": research_1source,
    }
    context2_size = len(json.dumps(context2, default=str))
    response2 = invoke_structured_agent(
        agent_name="market_research",
        task=task,
        context=context2,
    )
    print(f"  Context size: {context2_size} chars")
    print(f"  Status: {response2.status}")
    print(f"  Findings: {len(response2.findings)}")
    success2 = response2.status == "completed" and len(response2.findings) > 0
    print(f"  Result: {'PASS' if success2 else 'FAIL'}")
    
    # Test 3: Business context + 2 sources
    print("\n[TEST 3] Business context + 2 sources...")
    research_2sources = {
        "status": "completed",
        "sources": sources[:2],
        "query": research['query'],
    }
    context3 = {
        "business_context": business_profile,
        "business_goal": business_goal,
        "web_research": research_2sources,
    }
    context3_size = len(json.dumps(context3, default=str))
    response3 = invoke_structured_agent(
        agent_name="market_research",
        task=task,
        context=context3,
    )
    print(f"  Context size: {context3_size} chars")
    print(f"  Status: {response3.status}")
    print(f"  Findings: {len(response3.findings)}")
    success3 = response3.status == "completed" and len(response3.findings) > 0
    print(f"  Result: {'PASS' if success3 else 'FAIL'}")
    
    # Test 4: Business context + 3 sources
    print("\n[TEST 4] Business context + 3 sources...")
    research_3sources = {
        "status": "completed",
        "sources": sources[:3],
        "query": research['query'],
    }
    context4 = {
        "business_context": business_profile,
        "business_goal": business_goal,
        "web_research": research_3sources,
    }
    context4_size = len(json.dumps(context4, default=str))
    response4 = invoke_structured_agent(
        agent_name="market_research",
        task=task,
        context=context4,
    )
    print(f"  Context size: {context4_size} chars")
    print(f"  Status: {response4.status}")
    print(f"  Findings: {len(response4.findings)}")
    success4 = response4.status == "completed" and len(response4.findings) > 0
    print(f"  Result: {'PASS' if success4 else 'FAIL'}")
    
    # Test 5: Full context (all 5 sources) — the problem case
    print("\n[TEST 5] Business context + ALL 5 sources (full research)...")
    context5 = {
        "business_context": business_profile,
        "business_goal": business_goal,
        "web_research": research,
    }
    context5_size = len(json.dumps(context5, default=str))
    response5 = invoke_structured_agent(
        agent_name="market_research",
        task=task,
        context=context5,
    )
    print(f"  Context size: {context5_size} chars")
    print(f"  Status: {response5.status}")
    print(f"  Findings: {len(response5.findings)}")
    success5 = response5.status == "completed" and len(response5.findings) > 0
    print(f"  Result: {'PASS' if success5 else 'FAIL'}")
    
    # Summary
    print("\n" + "="*70)
    print("SUMMARY")
    print("="*70)
    results = [
        ("Test 1 (business only)", success1),
        ("Test 2 (business + 1 source)", success2),
        ("Test 3 (business + 2 sources)", success3),
        ("Test 4 (business + 3 sources)", success4),
        ("Test 5 (business + all 5)", success5),
    ]
    for name, result in results:
        print(f"  {name}: {'PASS' if result else 'FAIL'}")
    
    # Find the breaking point
    print("\nBreaking point analysis:")
    passing = sum(1 for _, r in results if r)
    if passing == 5:
        print("  All tests passed!")
    elif passing == 0:
        print("  All tests failed - issue with business context or task itself")
    else:
        # Find where it breaks
        for i, (name, result) in enumerate(results):
            if not result and (i == 0 or results[i-1][1]):
                print(f"  Breaking point: {name}")
                break
    
    return success5


if __name__ == "__main__":
    success = test_context_sizes()
    print(f"\nFinal result: {'PASS' if success else 'FAIL'}")
    sys.exit(0 if success else 1)

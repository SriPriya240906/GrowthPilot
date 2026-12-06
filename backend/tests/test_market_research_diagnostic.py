"""
Diagnostic test to check Olostep retrieval without LLM.
"""
import sys
import os
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from app.agents.specialists import collect_market_research


def test_olostep_retrieval():
    """
    Test that Olostep retrieval works for FreshBite Cafe scenario.
    """
    
    print("\n" + "="*80)
    print("OLOSTEP RETRIEVAL DIAGNOSTIC TEST")
    print("="*80)
    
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
    
    print("\nExecuting Olostep web research for FreshBite Cafe...")
    print(f"Location: {business_profile['city']}, {business_profile['state']}, {business_profile['country']}")
    
    research = collect_market_research(business_profile, business_goal)
    
    print(f"\n✓ Olostep Retrieval Results:")
    print(f"  Status: {research['status']}")
    print(f"  Sources retrieved: {len(research.get('sources', []))}")
    print(f"  Credits consumed: {research.get('credits_consumed', 'N/A')}")
    if research.get('warning'):
        print(f"  Warning: {research['warning']}")
    
    sources = research.get('sources', [])
    
    print(f"\nRetrieved Sources:")
    for i, source in enumerate(sources, 1):
        print(f"\n  {i}. {source.get('url')}")
        print(f"     Title: {source.get('title', 'N/A')}")
        content = source.get('markdown_content', '')
        content_len = len(content)
        print(f"     Content length: {content_len} chars")
        if content_len > 0:
            print(f"     Content preview: {content[:150]}...")
        else:
            print(f"     Content: (empty)")
    
    # Check if sources are usable
    has_content = any(len(s.get('markdown_content', '')) > 0 for s in sources)
    
    print(f"\n{'✓' if has_content else '⚠'} Sources with content: {sum(1 for s in sources if len(s.get('markdown_content', '')) > 0)} / {len(sources)}")
    
    return {
        'status': research['status'],
        'sources_count': len(sources),
        'credits_consumed': research.get('credits_consumed'),
        'has_content': has_content,
        'warning': research.get('warning'),
    }


if __name__ == "__main__":
    result = test_olostep_retrieval()
    
    print("\n" + "="*80)
    print("RESULT")
    print("="*80)
    for key, value in result.items():
        print(f"{key}: {value}")

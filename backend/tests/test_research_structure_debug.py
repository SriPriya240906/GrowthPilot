"""
Debug: Inspect the actual JSON structure of research sources to find serialization issues.
"""
import sys
import os
import json
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from app.agents.specialists import collect_market_research


def debug_research_structure():
    """Inspect research data structure."""
    
    business_profile = {
        "id": "freshbite-cafe-001",
        "name": "FreshBite Cafe",
        "description": "Fine dining cafe",
        "business_category": "Restaurant",
        "business_type": "Cafe",
        "city": "Coimbatore",
        "state": "Tamil Nadu",
        "country": "India",
        "website_url": "https://freshbite.example",
        "social_profiles": {"instagram": "@freshbitecafe"},
        "products_services": [{"name": "Dinner Menu"}],
        "target_audience": {"segment": "working professionals"},
        "unique_selling_points": ["Farm-to-table"],
        "competitor_names": ["The Dining Room"],
        "preferred_language": "en",
        "brand_voice": "Upscale",
    }
    
    business_goal = {
        "goal": "Increase weekday dinner reservations by 25%",
        "focus_areas": ["Local trends"],
        "timeframe": "90 days",
        "monthly_budget": 15000,
        "currency": "INR",
        "notes": "Target professionals",
    }
    
    print("Collecting research...")
    research = collect_market_research(business_profile, business_goal)
    
    print(f"\nResearch structure:")
    print(f"  status: {research['status']}")
    print(f"  query: {research['query'][:100]}...")
    print(f"  credits_consumed: {research.get('credits_consumed')}")
    print(f"  warning: {research.get('warning')}")
    
    sources = research.get('sources', [])
    print(f"\nSources count: {len(sources)}")
    
    for i, source in enumerate(sources[:2], 1):
        print(f"\nSource {i} structure:")
        print(f"  Keys: {list(source.keys())}")
        print(f"  url: {source.get('url')}")
        print(f"  title: {source.get('title')}")
        print(f"  description length: {len(source.get('description', ''))}")
        print(f"  markdown_content length: {len(source.get('markdown_content', ''))}")
        print(f"  markdown_content type: {type(source.get('markdown_content'))}")
        
        # Inspect markdown content for issues
        content = source.get('markdown_content', '')
        if content:
            print(f"  markdown_content first 100 chars: {repr(content[:100])}")
            # Check for problematic characters
            has_control_chars = any(ord(c) < 32 and c not in '\n\r\t' for c in content)
            has_null_bytes = '\x00' in content
            print(f"  Has control chars: {has_control_chars}")
            print(f"  Has null bytes: {has_null_bytes}")
    
    # Test JSON serialization
    print("\n" + "="*70)
    print("JSON Serialization Test")
    print("="*70)
    
    for i in range(1, len(sources) + 1):
        research_subset = {
            "status": "completed",
            "sources": sources[:i],
            "query": research['query'],
        }
        
        try:
            serialized = json.dumps(research_subset, indent=2, default=str)
            print(f"\nSources 1-{i}:")
            print(f"  Serialization: OK ({len(serialized)} chars)")
            # Try to parse it back
            parsed = json.loads(serialized)
            print(f"  Deserialization: OK ({len(parsed['sources'])} sources)")
        except Exception as e:
            print(f"\nSources 1-{i}:")
            print(f"  Serialization FAILED: {e}")


if __name__ == "__main__":
    debug_research_structure()

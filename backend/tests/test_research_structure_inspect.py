"""
Inspect Olostep research structure by reading test fixtures or previous results.
"""
import sys
import os
import json
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from unittest.mock import patch
from app.agents.specialists import collect_market_research


# Sample research response based on what we know from previous tests
MOCK_OLOSTEP_RESPONSE = {
    "search_id": "search_12345",
    "query": "specialty cafe market trends, customer behaviour and competitors...",
    "links": [
        {
            "url": "https://cluby.com/en-en/blog/more-restaurant-guests-on-weekdays/",
            "title": "More restaurant guests on weekdays: 6 ways",
            "description": "Article about restaurant guest patterns",
            "markdown_content": "X" * 1200,  # Simulate 1200 chars of content
        },
        {
            "url": "https://pos.toasttab.com/blog/data/restaurant-reservation-trends-2026",
            "title": "Restaurant reservation trends 2026",
            "description": "Article about reservation trends",
            "markdown_content": "Y" * 1200,
        },
        {
            "url": "https://www.eazydiner.com/food-trends/why-eazydiner-built-livetable",
            "title": "Why We Built Livetable For Indian Restaurants",
            "description": "Article about restaurant management",
            "markdown_content": "Z" * 1200,
        },
    ],
    "people": [],
    "companies": [],
    "credits_consumed": 15,
    "size_exceeded": False,
    "json_content": None,
}


def debug_research_structure():
    """Inspect research data structure using mock."""
    
    business_profile = {
        "id": "freshbite-001",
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
        "goal": "Increase weekday dinner reservations",
        "focus_areas": ["Local trends"],
        "timeframe": "90 days",
        "monthly_budget": 15000,
        "currency": "INR",
        "notes": "",
    }
    
    print("Mocking Olostep search and scrape...")
    with patch("app.agents.specialists.search_web", return_value=MOCK_OLOSTEP_RESPONSE):
        with patch("app.tools.olostep.scrape_url") as mock_scrape:
            # For any URL, return mock content
            def scrape_side_effect(url):
                return {
                    "scrape_id": "scrape_123",
                    "retrieve_id": "retrieve_123",
                    "url": url,
                    "markdown_content": "",  # Already have it from search
                    "text_content": "",
                    "json_content": None,
                    "page_status_code": 200,
                    "size_exceeded": False,
                    "credits_consumed": 1,
                }
            
            mock_scrape.side_effect = scrape_side_effect
            
            research = collect_market_research(business_profile, business_goal)
    
    print(f"\nResearch collected:")
    print(f"  Status: {research['status']}")
    print(f"  Sources: {len(research.get('sources', []))}")
    print(f"  Credits: {research.get('credits_consumed')}")
    
    sources = research.get('sources', [])
    
    for i, source in enumerate(sources[:3], 1):
        print(f"\nSource {i}:")
        print(f"  url: {source.get('url')}")
        print(f"  title: {source.get('title')[:50]}")
        print(f"  description length: {len(source.get('description', ''))}")
        print(f"  markdown_content length: {len(source.get('markdown_content', ''))}")
    
    # Test JSON serialization for progressively larger subsets
    print("\n" + "="*70)
    print("JSON Serialization Tests")
    print("="*70)
    
    for num_sources in [1, 2, 3, 4, 5]:
        if num_sources > len(sources):
            continue
        
        research_subset = {
            "status": "completed",
            "sources": sources[:num_sources],
            "query": research['query'],
        }
        
        try:
            serialized = json.dumps(research_subset, indent=2, default=str)
            parsed = json.loads(serialized)
            print(f"\n{num_sources} source(s):")
            print(f"  Serialized: {len(serialized)} chars")
            print(f"  Parsed back: {len(parsed['sources'])} sources")
            print(f"  Status: OK")
        except Exception as e:
            print(f"\n{num_sources} source(s):")
            print(f"  Status: FAILED - {type(e).__name__}: {e}")


if __name__ == "__main__":
    debug_research_structure()

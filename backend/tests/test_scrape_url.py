"""
Test Olostep scrape_url to see if it can retrieve content.
"""
import sys
import os
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from app.tools.olostep import scrape_url


def test_scrape():
    """Test scraping one URL from Olostep search results."""
    
    # One of the URLs from the previous Olostep search
    url = "https://cluby.com/en-en/blog/more-restaurant-guests-on-weekdays/"
    
    print(f"\nScraping URL: {url}")
    print("This will consume additional Olostep credits...\n")
    
    try:
        result = scrape_url(url)
        
        print(f"Scrape status:")
        print(f"  Scrape ID: {result.get('scrape_id')}")
        print(f"  Credits consumed: {result.get('credits_consumed')}")
        print(f"  Page status code: {result.get('page_status_code')}")
        
        markdown_content = result.get('markdown_content', '')
        print(f"\n  Markdown content length: {len(markdown_content)}")
        
        if markdown_content:
            print(f"  Content preview:\n{markdown_content[:300]}\n...")
        else:
            print(f"  No markdown content returned")
        
        return {
            'success': True,
            'credits_consumed': result.get('credits_consumed'),
            'has_content': len(markdown_content) > 0,
            'content_length': len(markdown_content),
        }
    except Exception as e:
        print(f"  Error: {e}")
        return {'success': False, 'error': str(e)}


if __name__ == "__main__":
    result = test_scrape()
    print(f"\nResult: {result}")

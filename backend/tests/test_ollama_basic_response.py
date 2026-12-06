"""
Test if Ollama can generate basic JSON output with minimal input.
"""
import sys
import os
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from app.llm.structured import get_chat_model
from langchain_core.messages import SystemMessage, HumanMessage
import json


def test_ollama_json_output():
    """Test if Ollama can produce JSON output."""
    
    model = get_chat_model()
    
    messages = [
        SystemMessage(content="You are a research analyst. Output ONLY valid JSON."),
        HumanMessage(content='Extract findings: {"findings": [{"title": "F1", "detail": "details"}], "outputs": ["out1"]}. Response should be JSON only.'),
    ]
    
    print("Testing Ollama JSON output with minimal input...")
    try:
        response = model.invoke(messages)
        print(f"Response type: {type(response)}")
        print(f"Response content: {response.content[:200]}")
        
        # Try to find JSON
        import re
        json_match = re.search(r'\{.*\}', response.content, re.DOTALL)
        if json_match:
            json_text = json_match.group(0)
            parsed = json.loads(json_text)
            print(f"JSON parsed successfully: {parsed}")
            return True
        else:
            print("No JSON found in response")
            return False
    except Exception as e:
        print(f"Error: {type(e).__name__}: {e}")
        return False


if __name__ == "__main__":
    success = test_ollama_json_output()
    sys.exit(0 if success else 1)

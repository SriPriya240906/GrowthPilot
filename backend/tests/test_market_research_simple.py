"""
Simple test to verify Market Research LLM instructions are updated.
"""
import sys
import os
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from app.llm.structured import ROLE_SYSTEM_INSTRUCTIONS, ROLE_OUTPUT_CHECKLIST

def test_market_research_instructions_updated():
    """Verify that market_research role has been updated with explicit 3-5 findings guidance."""
    
    mr_instructions = ROLE_SYSTEM_INSTRUCTIONS.get("market_research", "")
    
    # Verify key improvements are in place
    assert "Produce at least 3-5 findings total" in mr_instructions, \
        "Instructions should explicitly request 3-5 findings"
    
    assert "VERIFIED findings" in mr_instructions, \
        "Instructions should mention VERIFIED findings"
    
    assert "ASSUMPTION findings" in mr_instructions, \
        "Instructions should mention ASSUMPTION findings"
    
    assert "RECOMMENDATION findings" in mr_instructions, \
        "Instructions should mention RECOMMENDATION findings"
    
    assert "substantive detail" in mr_instructions, \
        "Instructions should emphasize substantive detail"
    
    # Verify output checklist is correct
    mr_checklist = ROLE_OUTPUT_CHECKLIST.get("market_research", "")
    assert "mix of verified/assumption/recommendation" in mr_checklist, \
        "Checklist should specify evidence type mix"
    
    assert "trend summaries" in mr_checklist, \
        "Checklist should specify output types"
    
    print("✓ Market Research instructions properly updated")
    print(f"\nMarket Research Role Instructions:\n{mr_instructions}\n")
    print(f"Market Research Output Checklist:\n{mr_checklist}\n")


if __name__ == "__main__":
    test_market_research_instructions_updated()
    print("All tests passed!")

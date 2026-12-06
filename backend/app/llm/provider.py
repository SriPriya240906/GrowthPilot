
from langchain_core.language_models.chat_models import BaseChatModel
from langchain_ollama import ChatOllama
from langchain_openai import ChatOpenAI

from app.core.config import settings


def get_chat_model() -> BaseChatModel:
    """Return the configured chat model for GrowthPilot agents."""

    if settings.llm_provider == "ollama":
        return ChatOllama(
            model=settings.ollama_model,
            base_url=settings.ollama_base_url,
            temperature=settings.ollama_temperature,
            num_predict=settings.ollama_num_predict,
            reasoning=False,
            client_kwargs={"timeout": settings.ollama_timeout_seconds},
        )

    if settings.llm_provider == "openai":
        if settings.openai_api_key is None:
            raise RuntimeError(
                "OPENAI_API_KEY is required when LLM_PROVIDER is openai."
            )

        return ChatOpenAI(
            model=settings.openai_model,
            api_key=settings.openai_api_key.get_secret_value(),
            temperature=0,
        )
    
    raise ValueError(
        f"Unsupported LLM provider: {settings.llm_provider}"
    )

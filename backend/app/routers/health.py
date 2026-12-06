import datetime
import logging
import os

import httpx
from fastapi import APIRouter, HTTPException
from app.services.embedding import EmbeddingService
from app.services.gemini import GeminiService
from app.models.schemas import HealthResponse

router = APIRouter()
logger = logging.getLogger(__name__)

@router.get("/health", response_model=HealthResponse)
async def health_check():
    """Route pour diagnostiquer l'état du service"""
    status_data = {
        "status": "ok",
        "version": "2.0.0",
        "timestamp": str(datetime.datetime.now()),
        "components": {}
    }
    
    # Vérifier si le modèle d'embedding peut être chargé
    try:
        model = EmbeddingService.get_model()
        transformer = model._modules.get('0')
        model_config = getattr(getattr(transformer, "auto_model", None), "config", None)
        status_data["components"]["embedding_model"] = {
            "status": "ok",
            "name": getattr(model_config, "name_or_path", "unknown"),
            "dimensions": model.get_sentence_embedding_dimension()
        }
    except Exception as e:
        status_data["components"]["embedding_model"] = {
            "status": "error",
            "message": str(e)
        }
        status_data["status"] = "degraded"
    
    # Check configuration only: health probes should not consume a model request.
    try:
        GeminiService._required_api_key()
        status_data["components"]["gemini_api"] = {"status": "configured"}
    except RuntimeError:
        status_data["components"]["gemini_api"] = {
            "status": "error",
            "message": "Gemini API key is not configured"
        }
        status_data["status"] = "degraded"

    return status_data
        
@router.get("/search/health")
async def search_health_check():
    """Endpoint de vérification de santé pour le module de recherche"""
    try:
        # Vérifications basiques
        services_status = {
            "serpapi_configured": bool(os.getenv("SERPAPI_KEY")),
            "gemini_configured": bool(os.getenv("GEMINI_API_KEY")),
            "max_results_limit": 20,
            "timeout_configured": 30
        }
        
        # Test simple de connectivité
        test_connection = True
        try:
            async with httpx.AsyncClient(timeout=5) as client:
                await client.get("https://httpbin.org/status/200")
        except httpx.HTTPError:
            test_connection = False
        
        return {
            "status": "healthy" if services_status["serpapi_configured"] and services_status["gemini_configured"] and test_connection else "degraded",
            "message": "Module de recherche éducative opérationnel",
            "services": services_status,
            "network_connectivity": test_connection,
            "timestamp": datetime.datetime.now(datetime.timezone.utc).isoformat()
        }
        
    except Exception as e:
        logger.error(f"Erreur health check: {e}")
        raise HTTPException(
            status_code=503, 
            detail="Erreur lors de la vérification des services de recherche"
        )
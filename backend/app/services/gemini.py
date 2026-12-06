import asyncio
import concurrent.futures
import logging
import os
import requests
import re
from typing import Dict, List, Any, Optional
from fastapi import HTTPException
import google.generativeai as genai

logger = logging.getLogger(__name__)

class GeminiService:
    # Clé API depuis l'environnement uniquement
    API_KEY = os.getenv("GEMINI_API_KEY")

    @staticmethod
    def _required_api_key() -> str:
        api_key = os.getenv("GEMINI_API_KEY")
        if not api_key:
            raise RuntimeError("GEMINI_API_KEY must be configured")
        return api_key

    # API URL et configuration d'en-têtes pour méthode HTTP directe
    MODEL = os.getenv("GEMINI_MODEL", "gemini-3.5-flash")
    GEMINI_TIMEOUT = float(os.getenv("GEMINI_TIMEOUT", "15"))
    NVIDIA_MODEL = os.getenv("CHAT_MODEL", "stepfun-ai/step-5-preview")
    NVIDIA_BASE_URL = os.getenv("OPENAI_BASE_URL", "https://integrate.api.nvidia.com/v1")
    GROQ_MODEL = os.getenv("GROQ_MODEL", "openai/gpt-oss-120b")
    GROQ_BASE_URL = os.getenv("GROQ_BASE_URL", "https://api.groq.com/openai/v1")
    API_URL = "https://generativelanguage.googleapis.com/v1beta/models/" + MODEL + ":generateContent"
    HEADERS = {"Content-Type": "application/json"}
    
    # Configuration pour la bibliothèque officielle
    @classmethod
    def initialize_client(cls):
        """Initialise le client officiel Google Generative AI"""
        genai.configure(api_key=cls._required_api_key())
    
    @classmethod
    def query_rest_api(cls, prompt: str) -> Dict[str, Any]:
        """
        Envoie une requête à Gemini via l'API REST.
        
        Args:
            prompt: Le texte du prompt
            
        Returns:
            Dict: La réponse JSON de l'API
            
        Raises:
            HTTPException: Si une erreur survient lors de l'appel à l'API
        """
        payload = {
            "contents": [
                {
                    "parts": [
                        {
                            "text": prompt
                        }
                    ]
                }
            ]
        }
        try:
            response = requests.post(cls.API_URL, headers={**cls.HEADERS, "x-goog-api-key": cls._required_api_key()}, json=payload, timeout=cls.GEMINI_TIMEOUT)
            response.raise_for_status()
            return response.json()
        except requests.exceptions.RequestException as e:
            logger.warning(f"Gemini REST indisponible ({e}), bascule sur Groq puis NVIDIA")
            last_err = None
            for name, fn in (("Groq", cls._groq_text), ("NVIDIA", cls._nvidia_text)):
                try:
                    text = fn(prompt)
                    return {"candidates": [{"content": {"parts": [{"text": text}]}}]}
                except Exception as e2:
                    logger.warning(f"Fallback {name} échoué: {e2}")
                    last_err = e2
            raise HTTPException(status_code=500, detail=f"Erreur lors de l'appel à l'API Gemini: {str(e)}")
    
    @classmethod
    async def generate_text(cls, prompt: str) -> str:
        """
        Génère du texte via le client officiel Google Generative AI.
        
        Args:
            prompt: Le texte du prompt
            
        Returns:
            str: Le texte généré
            
        Raises:
            HTTPException: Si une erreur survient lors de la génération
        """
        try:
            return await asyncio.to_thread(cls.generate_text_with_fallback, prompt)
        except HTTPException:
            raise
        except Exception as e:
            logger.error(f"Erreur lors de la génération de texte avec Gemini: {str(e)}")
            raise HTTPException(status_code=500, detail=f"Erreur lors de la génération de texte: {str(e)}")

    @classmethod
    def _gemini_text_sync(cls, prompt: str) -> str:
        """Appel Gemini synchrone (exécuté dans un thread séparé)."""
        cls.initialize_client()
        model = genai.GenerativeModel(model_name=os.getenv("GEMINI_MODEL", "gemini-3.5-flash"))
        return model.generate_content(prompt).text

    @classmethod
    def _openai_compat_text(cls, base_url: str, api_key: str, model: str, prompt: str) -> str:
        """Appel à une API compatible OpenAI (NVIDIA, Groq...)."""
        resp = requests.post(
            base_url.rstrip("/") + "/chat/completions",
            headers={"Authorization": f"Bearer {api_key}", "Content-Type": "application/json"},
            json={
                "model": model,
                "messages": [{"role": "user", "content": prompt}],
                "max_tokens": 4096,
                "temperature": 0.7,
            },
            timeout=90,
        )
        resp.raise_for_status()
        msg = resp.json()["choices"][0]["message"]
        return (msg.get("content") or msg.get("reasoning_content") or "").strip()

    @classmethod
    def _nvidia_text(cls, prompt: str) -> str:
        """Fallback via l'API NVIDIA (compatible OpenAI)."""
        api_key = os.getenv("NVIDIA_API_KEY") or os.getenv("OPENAI_API_KEY")
        if not api_key:
            raise RuntimeError("Aucune clé NVIDIA disponible pour le fallback")
        return cls._openai_compat_text(cls.NVIDIA_BASE_URL, api_key, cls.NVIDIA_MODEL, prompt)

    @classmethod
    def _groq_text(cls, prompt: str) -> str:
        """Fallback via l'API Groq (compatible OpenAI)."""
        api_key = os.getenv("GROQ_API_KEY")
        if not api_key:
            raise RuntimeError("Aucune clé Groq disponible pour le fallback")
        return cls._openai_compat_text(cls.GROQ_BASE_URL, api_key, cls.GROQ_MODEL, prompt)

    @classmethod
    def generate_text_with_fallback(cls, prompt: str) -> str:
        """Gemini d'abord avec timeout court, puis NVIDIA en secours."""
        executor = concurrent.futures.ThreadPoolExecutor(max_workers=1)
        future = executor.submit(cls._gemini_text_sync, prompt)
        try:
            return future.result(timeout=cls.GEMINI_TIMEOUT)
        except Exception as e:
            logger.warning(f"Gemini indisponible ({e}), bascule sur Groq puis NVIDIA")
            last_err = None
            for name, fn in (("Groq", cls._groq_text), ("NVIDIA", cls._nvidia_text)):
                try:
                    return fn(prompt)
                except Exception as e2:
                    logger.warning(f"Fallback {name} échoué: {e2}")
                    last_err = e2
            raise HTTPException(status_code=500, detail=f"Erreur IA: {last_err}")
        finally:
            executor.shutdown(wait=False)

    @classmethod
    def parse_qcm_text(cls, qcm_text: str) -> List[Dict[str, Any]]:
        """
        Transforme le texte brut généré en structure JSON de QCM.
        
        Args:
            qcm_text: Le texte QCM généré par Gemini
            
        Returns:
            List[Dict]: Questions QCM structurées
        """
        questions = []
        qcm_blocks = qcm_text.strip().split('\n\n')

        for block in qcm_blocks:
            lines = block.strip().split('\n')
            if len(lines) < 6:
                continue  # Ignorer si format incorrect

            # Nettoyer le numéro de la question
            question_text = lines[0].strip()
            question_text = re.sub(r'^\d+\.\s*', '', question_text)  # Supprimer le numéro s'il existe

            options = {
                'a': lines[1][2:].strip(),
                'b': lines[2][2:].strip(),
                'c': lines[3][2:].strip(),
                'd': lines[4][2:].strip()
            }
            
            # Extraire seulement la lettre de la réponse correcte
            correct_line = lines[5].split(":")[-1].strip().lower()
            correct = re.search(r'[abcd]', correct_line)
            correct_answer = correct.group(0) if correct else 'a'  # Défaut à 'a' en cas d'erreur

            questions.append({
                "question": question_text,
                "options": options,
                "correct_answer": correct_answer
            })

        return questions
    
    @classmethod
    def generate_explanation(cls, question: str, options: Dict[str, str], 
                           correct_answer: str, context: Optional[str] = None) -> str:
        """
        Génère une explication pour la réponse correcte en utilisant le contexte.
        
        Args:
            question: Texte de la question
            options: Options de réponse
            correct_answer: Lettre de la réponse correcte
            context: Contexte extrait du document (optionnel)
            
        Returns:
            str: Explication générée
        """
        # Retirer tout caractère non alphabétique (comme les parenthèses)
        clean_correct_answer = ''.join(c for c in correct_answer if c.isalpha()).lower()
        
        prompt = f"""
        Je suis en train d'aider un étudiant à comprendre pourquoi la réponse est correcte.
        
        Question : {question}
        Options :
        a) {options['a']}
        b) {options['b']}
        c) {options['c']}
        d) {options['d']}
        
        La réponse correcte est : {clean_correct_answer}) {options.get(clean_correct_answer, "Réponse non trouvée")}
        
        Contexte extrait du document :
        {context or "Le contexte n'est pas disponible pour cette question."}
        
        Fournir une explication claire et pédagogique de 2-3 phrases de pourquoi cette réponse est correcte, 
        en se basant sur le contexte fourni. Ne pas mentionner le "contexte extrait" dans votre réponse.
        """
        
        try:
            response = cls.query_rest_api(prompt)
            explanation = response["candidates"][0]["content"]["parts"][0]["text"].strip()
            return explanation
        except Exception as e:
            logger.error(f"Erreur lors de la génération d'explication: {e}")
            return "Pas d'explication disponible pour cette question."
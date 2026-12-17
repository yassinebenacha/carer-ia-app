import asyncio
import json
import os
import unittest
from types import SimpleNamespace
from typing import Optional
from unittest.mock import patch

from fastapi import HTTPException

from app.routers import chatbot


class FakeStream:
    def __init__(self, chunks):
        self.chunks = iter(chunks)
        self.closed = False

    def __aiter__(self):
        return self

    async def __anext__(self):
        try:
            return next(self.chunks)
        except StopIteration:
            raise StopAsyncIteration

    async def close(self):
        self.closed = True


class FakeCompletions:
    def __init__(self):
        self.stream_chunks = []
        self.response_content = "A concise final answer."
        self.error: Optional[Exception] = None
        self.calls = []

    async def create(self, **kwargs):
        self.calls.append(kwargs)
        if self.error:
            raise self.error
        if kwargs.get("stream"):
            return FakeStream(self.stream_chunks)
        message = SimpleNamespace(content=self.response_content, reasoning_content="hidden internal reasoning")
        return SimpleNamespace(choices=[SimpleNamespace(message=message)])


class ChatbotTests(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        chatbot.conversation_history.clear()
        chatbot.session_activity.clear()
        chatbot.session_locks.clear()
        self.completions = FakeCompletions()
        self.client = SimpleNamespace(chat=SimpleNamespace(completions=self.completions))
        self.original_chat_client = chatbot._chat_client
        chatbot._chat_client = self.client
        self.env_patch = patch.dict(os.environ, {"NVIDIA_API_KEY": "unit-test-key"})
        self.env_patch.start()

    async def asyncTearDown(self):
        self.env_patch.stop()
        chatbot._chat_client = self.original_chat_client
        chatbot.conversation_history.clear()
        chatbot.session_activity.clear()
        chatbot.session_locks.clear()

    async def test_greetings_and_common_qcm_faqs_are_fast_and_localised(self):
        self.assertEqual(
            chatbot.get_fast_response("hello"),
            "Hello! Welcome to PrepGenius. How can I help you with your learning today?",
        )
        french_greeting = chatbot.get_fast_response("bonjour") or ""
        arabic_greeting = chatbot.get_fast_response("مرحبا") or ""
        qcm_answer = chatbot.get_fast_response("Comment marchent les QCM ?") or ""
        self.assertIn("Bienvenue sur PrepGenius", french_greeting)
        self.assertIn("مرحبًا", arabic_greeting)
        self.assertIn("feedback instantané", qcm_answer)
        self.assertIn("QCMs let you test", chatbot.get_fast_response("How do QCMs work?") or "")
        self.assertIsNone(chatbot.get_fast_response("How do I answer this QCM about photosynthesis?"))
        self.assertIn("منصة مجانية", chatbot.get_fast_response("ما هي PrepGenius؟") or "")
        self.assertIn("Upload a course PDF", chatbot.get_fast_response("Can you explain how to summarize a course PDF?") or "")
        self.assertIn("AI research assistant", chatbot.get_fast_response("How does AI research work?") or "")
        self.assertEqual(self.completions.calls, [])

    async def test_platform_pdf_and_research_questions_have_feature_answers(self):
        platform_answer = chatbot.get_fast_response("Qu'est-ce que PrepGenius ?") or ""
        pdf_answer = chatbot.get_fast_response("Comment résumer un PDF de cours ?") or ""
        research_answer = chatbot.get_fast_response("Comment fonctionne la recherche IA ?") or ""
        self.assertIn("plateforme gratuite", platform_answer)
        self.assertIn("PDF de cours", pdf_answer)
        self.assertIn("ressources éducatives", research_answer)

    async def test_prompt_uses_previous_turn_once_and_never_adds_current_turn_twice(self):
        session_id = chatbot.get_or_create_session_id()
        chatbot.add_to_conversation(session_id, "user", "Earlier question")
        chatbot.add_to_conversation(session_id, "assistant", "Earlier answer")

        messages = chatbot._build_messages(session_id, "Tell me more about sources")

        self.assertEqual(sum(item["content"] == "Tell me more about sources" for item in messages), 1)
        self.assertIn("same language", chatbot.SYSTEM_PROMPT)
        self.assertIn("Never reveal or discuss hidden reasoning", chatbot.SYSTEM_PROMPT)

    async def test_provider_response_uses_content_and_ignores_reasoning_field(self):
        session_id = chatbot.get_or_create_session_id()
        result = await chatbot.get_chatbot_response("Help me compare two biology sources", session_id)

        self.assertEqual(result, "A concise final answer.")
        self.assertNotIn("hidden internal reasoning", result)
        self.assertNotIn("reasoning_content", chatbot._completion_options(session_id, "follow-up"))

    async def test_non_streaming_endpoint_cleans_reasoning_markup(self):
        self.completions.response_content = "<think>private thoughts</think>Final answer: A short response."
        session_id = chatbot.get_or_create_session_id()

        result = await chatbot.get_chatbot_response("Help me compare two biology sources", session_id)

        self.assertEqual(result, "A short response.")
        self.assertNotIn("private thoughts", result)
        self.assertEqual(chatbot._clean_final_answer("Let me think through this carefully."), "")
        self.assertEqual(
            chatbot._clean_final_answer("Let me think privately.\nFinal answer: Short and helpful."),
            "Short and helpful.",
        )

    async def test_streaming_never_sends_reasoning_channel(self):
        self.completions.stream_chunks = [
            SimpleNamespace(choices=[SimpleNamespace(delta=SimpleNamespace(content=None, reasoning_content="private thought"))]),
            SimpleNamespace(choices=[SimpleNamespace(delta=SimpleNamespace(content="<think>private content-channel thought</think>Here is the final answer.", reasoning_content=None))]),
        ]
        response = await chatbot.stream_chat(chatbot.ChatMessage(message="Help me compare two biology sources"))
        chunks = []
        async for chunk in response.body_iterator:
            chunks.append(chunk.decode() if isinstance(chunk, bytes) else chunk)
        body = "".join(chunks)

        data = [json.loads(line[6:]) for line in body.splitlines() if line.startswith("data: ")]
        streamed_answer = "".join(item.get("token", "") for item in data)
        self.assertEqual(streamed_answer, "Here is the final answer.")
        self.assertNotIn("private thought", body)
        self.assertNotIn("private content-channel thought", body)
        self.assertIn('event: done', body)
        self.assertTrue(chatbot.conversation_history)

    async def test_failed_provider_returns_generic_error_without_provider_details(self):
        self.completions.error = TimeoutError("private provider diagnostic")
        session_id = chatbot.get_or_create_session_id()

        with self.assertRaises(HTTPException) as caught:
            await chatbot.get_chatbot_response("Help me compare two biology sources", session_id)

        self.assertEqual(caught.exception.status_code, 503)
        self.assertNotIn("private provider diagnostic", caught.exception.detail)

    async def test_unrelated_question_is_redirected_without_internal_policy_talk(self):
        question = "What is the best restaurant in Paris?"
        self.assertIsNone(chatbot.get_fast_response(question))
        self.assertIn("briefly and politely redirect", chatbot.SYSTEM_PROMPT)
        self.assertNotIn("I cannot answer this question", chatbot.SYSTEM_PROMPT)

    async def test_follow_up_receives_the_previous_completed_turn(self):
        session_id = chatbot.get_or_create_session_id()
        await chatbot.chat_with_bot(chatbot.ChatMessage(message="Compare two biology sources", session_id=session_id))
        await chatbot.chat_with_bot(chatbot.ChatMessage(message="What should I check next?", session_id=session_id))

        second_prompt = self.completions.calls[1]["messages"]
        self.assertIn("Compare two biology sources", [item["content"] for item in second_prompt])
        self.assertIn("A concise final answer.", [item["content"] for item in second_prompt])
        self.assertEqual(sum(item["content"] == "What should I check next?" for item in second_prompt), 1)

    async def test_client_requires_environment_credentials_and_sets_timeout(self):
        with patch.dict(os.environ, {"NVIDIA_API_KEY": "", "OPENAI_API_KEY": ""}):
            with patch.object(chatbot, "_chat_client", None):
                with self.assertRaises(RuntimeError):
                    chatbot._get_chat_client()

        with patch.dict(os.environ, {"NVIDIA_API_KEY": "unit-test-key"}):
            with patch.object(chatbot, "_chat_client", None):
                with patch.object(chatbot, "AsyncOpenAI") as client_factory:
                    chatbot._get_chat_client()
                    self.assertEqual(client_factory.call_args.kwargs["timeout"], chatbot.CHAT_TIMEOUT_SECONDS)
                    self.assertEqual(client_factory.call_args.kwargs["max_retries"], 0)

    async def test_slow_provider_latency_is_measured_in_the_response(self):
        async def delayed_create(**kwargs):
            await asyncio.sleep(0.02)
            message = SimpleNamespace(content="A measured answer.", reasoning_content=None)
            return SimpleNamespace(choices=[SimpleNamespace(message=message)])

        self.completions.create = delayed_create
        result = await chatbot.chat_with_bot(chatbot.ChatMessage(message="Compare these biology sources"))

        self.assertGreaterEqual(result.latency_ms, 15)

    async def test_stream_filter_discards_reasoning_markup_and_analysis_preamble(self):
        output_filter = chatbot._FinalAnswerFilter()
        visible = "".join([
            output_filter.feed("<think>private reasoning"),
            output_filter.feed(" continues</think>The final answer is useful."),
            output_filter.feed("", final=True),
        ])
        self.assertEqual(visible, "The final answer is useful.")

        analysis_filter = chatbot._FinalAnswerFilter()
        visible = "".join([
            analysis_filter.feed("Analysis:"),
            analysis_filter.feed("hidden deliberation"),
            analysis_filter.feed("\nFinal answer: concise response"),
            analysis_filter.feed("", final=True),
        ])
        self.assertEqual(visible, "concise response")

        french_filter = chatbot._FinalAnswerFilter()
        visible = "".join([
            french_filter.feed("Raisonnement:"),
            french_filter.feed("délibération privée"),
            french_filter.feed("\nRéponse finale: réponse concise"),
            french_filter.feed("", final=True),
        ])
        self.assertEqual(visible, "réponse concise")

    async def test_history_is_bounded(self):
        session_id = chatbot.get_or_create_session_id()
        for index in range(chatbot.MAX_HISTORY_MESSAGES + 6):
            chatbot.add_to_conversation(session_id, "user", f"message {index}")

        self.assertEqual(len(chatbot.conversation_history[session_id]), chatbot.MAX_HISTORY_MESSAGES)
        self.assertIn("message 25", chatbot.conversation_history[session_id][-1]["content"])

    async def test_same_session_provider_calls_are_serialized(self):
        active = 0
        maximum_active = 0

        async def delayed_create(**kwargs):
            nonlocal active, maximum_active
            active += 1
            maximum_active = max(maximum_active, active)
            await asyncio.sleep(0.01)
            active -= 1
            message = SimpleNamespace(content="A helpful answer.", reasoning_content=None)
            return SimpleNamespace(choices=[SimpleNamespace(message=message)])

        self.completions.create = delayed_create
        session_id = chatbot.get_or_create_session_id()
        requests = [
            chatbot.chat_with_bot(chatbot.ChatMessage(message="Compare two sources", session_id=session_id)),
            chatbot.chat_with_bot(chatbot.ChatMessage(message="Explain the next step", session_id=session_id)),
        ]
        await asyncio.gather(*requests)

        self.assertEqual(maximum_active, 1)
        self.assertEqual(len(chatbot.conversation_history[session_id]), 4)


if __name__ == "__main__":
    unittest.main()

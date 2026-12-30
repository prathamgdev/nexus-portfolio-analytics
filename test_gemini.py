
import os
from dotenv import load_dotenv
from google import genai

load_dotenv()

api_key = os.getenv("GOOGLE_API_KEY")

if not api_key:
    raise ValueError("API key not found in .env file")

client = genai.Client(api_key=api_key)

print("\nConnecting to Gemini API...")

print("\nAvailable Gemini Models:")

for model in client.models.list():
    if "generateContent" in (model.supported_actions or []):
        print(model.name)

print("\nGemini API connection successful!")

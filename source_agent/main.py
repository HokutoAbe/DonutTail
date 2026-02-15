import functions_framework
import json
import os
from google import genai
from google.genai import types
import prompt_analysis
import prompt_manual_update

# Clients will be initialized lazily
_client = None

def get_genai_client():
    global _client
    if _client is None:
        api_key = os.environ.get("GEMINI_API_KEY")
        if not api_key:
            raise ValueError("GEMINI_API_KEY environment variable is not set.")
        _client = genai.Client(api_key=api_key)
    return _client

@functions_framework.http
def process_agent_request(request):
    """
    Agent main logic
    """
    if request.method == 'OPTIONS':
        headers = {
            'Access-Control-Allow-Origin': '*',
            'Access-Control-Allow-Methods': 'POST, GET, OPTIONS',
            'Access-Control-Allow-Headers': 'Content-Type',
            'Access-Control-Max-Age': '3600'
        }
        return ('', 204, headers)

    headers = {'Access-Control-Allow-Origin': '*'}
    request_json = request.get_json(silent=True)
    if not request_json:
        return (json.dumps({"error": "Invalid JSON"}), 400, {**headers, 'Content-Type': 'application/json'})

    action = request_json.get("action")
    
    if action == "analysis":
        return handle_analysis(request_json, headers)
    elif action == "manual_update":
        return handle_manual_update(request_json, headers)
    else:
        return (json.dumps({"error": f"Unknown action: {action}"}), 400, {**headers, 'Content-Type': 'application/json'})

def handle_analysis(request_json, headers):
    system_prompt = request_json.get("system_prompt")
    context_str = request_json.get("context_str")
    current_time = request_json.get("current_time")
    requester = request_json.get("requester")
    chat_text = request_json.get("chat_text")

    prompt_text = prompt_analysis.get_prompt(
        system_prompt=system_prompt,
        context_str=context_str,
        current_time=current_time,
        requester=requester,
        chat_text=chat_text
    )
    
    client = get_genai_client()
    config = types.GenerateContentConfig(response_mime_type="application/json", temperature=0.0)
    response = client.models.generate_content(
        model='gemini-2.0-flash',
        contents=prompt_text,
        config=config
    )
    return (response.text, 200, {**headers, 'Content-Type': 'application/json'})

def handle_manual_update(request_json, headers):
    main_goal = request_json.get("main_goal")
    current_description = request_json.get("current_description")
    current_status = request_json.get("current_status")
    new_status = request_json.get("new_status")

    prompt = prompt_manual_update.get_prompt(
        main_goal=main_goal,
        current_description=current_description,
        current_status=current_status,
        new_status=new_status
    )
    client = get_genai_client()
    config = types.GenerateContentConfig(response_mime_type="application/json", temperature=0.0)
    ai_response = client.models.generate_content(model='gemini-2.0-flash', contents=prompt, config=config)
    return (ai_response.text, 200, {**headers, 'Content-Type': 'application/json'})

import functions_framework
import json
import os
import io
import csv
import requests
from datetime import datetime
from google.cloud import firestore
import hashlib
import secrets
import traceback

# Clients will be initialized lazily
_client = None
_db = None

AGENT_URL = os.environ.get("AGENT_URL")

def call_agent(payload):
    if not AGENT_URL:
        print("AGENT_URL is not set")
        return None
    try:
        resp = requests.post(AGENT_URL, json=payload)
        resp.raise_for_status()
        return resp.json()
    except Exception as e:
        print(f"Error calling agent: {e}")
        return None

def get_firestore_client():
    global _db
    if _db is None:
        # Default project ID will be detected from environment
        _db = firestore.Client(database="donut-tail")
    return _db

# COLLECTION_NAME, etc. are still used, but db is now accessed via get_firestore_client()
COLLECTION_NAME = "chat_history"
WORKSPACE_COLLECTION = "workspaces"
USERS_COLLECTION = "users"
MESSAGES_COLLECTION = "messages"

def hash_password(password):
    salt = secrets.token_hex(16)
    hashed = hashlib.pbkdf2_hmac('sha256', password.encode('utf-8'), salt.encode('utf-8'), 50000)
    return f"{salt}${hashed.hex()}"

def verify_password(password, stored_password):
    if not stored_password or '$' not in stored_password:
        return False
    salt, hashed_hex = stored_password.split('$')
    hashed = hashlib.pbkdf2_hmac('sha256', password.encode('utf-8'), salt.encode('utf-8'), 50000)
    return hashed.hex() == hashed_hex

def save_user(user_data):
    """
    ユーザー情報を保存する
    """
    try:
        db = get_firestore_client()
        user_id = user_data.get("id")
        db.collection(USERS_COLLECTION).document(user_id).set(user_data, merge=True)
        return True
    except Exception as e:
        print(f"Error saving user: {e}")
        return False

def get_all_users():
    """
    登録されている全ユーザーを取得する
    """
    try:
        db = get_firestore_client()
        docs = db.collection(USERS_COLLECTION).stream()
        return [doc.to_dict() for doc in docs]
    except Exception as e:
        print(f"Error getting users: {e}")
        return []

def get_workspace_info(workspace_id):
    """
    ワークスペースのメタデータ（メンバー一覧など）を取得する
    """
    try:
        db = get_firestore_client()
        doc = db.collection(WORKSPACE_COLLECTION).document(workspace_id).get()
        if doc.exists:
            return doc.to_dict()
        return None
    except Exception as e:
        print(f"Error getting workspace info: {e}")
        return None

def save_workspace_info(workspace_id, data):
    """
    ワークスペースのメタデータを保存・更新する
    """
    try:
        db = get_firestore_client()
        db.collection(WORKSPACE_COLLECTION).document(workspace_id).set(data, merge=True)
        return True
    except Exception as e:
        print(f"Error saving workspace info: {e}")
        return False

def save_to_firestore(record):
    """
    Firestoreに新しいレコードを保存する
    """
    try:
        db = get_firestore_client()
        # ドキュメントIDは自動生成（追記型のため）
        db.collection(COLLECTION_NAME).add(record)
        print(f"Successfully saved to Firestore: {record.get('thread_id')}")
    except Exception as e:
        print(f"Error saving to Firestore: {e}")

def get_context_from_firestore(thread_id, workspace_id):
    """
    指定されたthread_idとworkspace_idに紐付く最新のレコードをFirestoreから取得する
    """
    try:
        print(f"Searching Firestore for thread_id: {thread_id} in workspace: {workspace_id}")
        
        db = get_firestore_client()
        # まずは文字列として検索
        docs_stream = db.collection(COLLECTION_NAME)\
            .where("workspace_id", "==", workspace_id)\
            .where("thread_id", "==", str(thread_id))\
            .stream()
        records = [doc.to_dict() for doc in docs_stream]
        
        # 見つらからない場合は数値としても試行（もし可能なら）
        if not records:
            try:
                db = get_firestore_client()
                num_tid = int(thread_id)
                docs_stream = db.collection(COLLECTION_NAME)\
                    .where("workspace_id", "==", workspace_id)\
                    .where("thread_id", "==", num_tid)\
                    .stream()
                records = [doc.to_dict() for doc in docs_stream]
            except (ValueError, TypeError):
                pass
        
        if not records:
            print(f"No records found for thread_id: {thread_id}")
            return None
            
        # 最後に更新されたものを取得
        records.sort(key=lambda x: x.get("last_updated", ""), reverse=True)
        return records[0]
    except Exception as e:
        print(f"Error reading context from Firestore: {e}")
        return None
def save_chat_message(workspace_id, message_data):
    """
    チャットメッセージをFirestoreに保存する
    """
    try:
        db = get_firestore_client()
        msg_id = message_data.get("id")
        # どのワークスペースのメッセージか識別できるようにフィールドを追加
        message_data["workspace_id"] = workspace_id
        db.collection(MESSAGES_COLLECTION).document(msg_id).set(message_data)
        return True
    except Exception as e:
        print(f"Error saving chat message: {e}")
        return False

def get_chat_messages(workspace_id):
    """
    指定されたワークスペースのチャット履歴をFirestoreから取得する
    """
    try:
        db = get_firestore_client()
        docs = db.collection(MESSAGES_COLLECTION)\
            .where("workspace_id", "==", workspace_id)\
            .stream()
        
        messages = []
        for doc in docs:
            messages.append(doc.to_dict())
        
        # タイムスタンプ順にソート (クライアント側でも行うが、サーバー側でも基本の順序を整える)
        messages.sort(key=lambda x: x.get("timestamp", ""))
        return messages
    except Exception as e:
        print(f"Error getting chat messages: {e}")
        return []

def handle_csv_export(workspace_id, headers):
    try:
        db = get_firestore_client()
        fieldnames = ["thread_id", "channel_id", "current_owner", "assignee", "requester", "status", "description", "deadline", "main_goal", "last_updated", "workspace_id"]
        # インデックス未作成によるエラーを避けるため、Firestore側でのorder_byを外し、メモリ上でソートします
        docs = db.collection(COLLECTION_NAME).where("workspace_id", "==", workspace_id).stream()
        
        all_records = []
        for doc in docs:
            all_records.append(doc.to_dict())
        
        # 最新順に並び替え
        all_records.sort(key=lambda x: x.get("last_updated", ""), reverse=False)
        
        output = io.StringIO()
        writer = csv.DictWriter(output, fieldnames=fieldnames)
        writer.writeheader()
        
        for data in all_records:
            clean_row = {k: data.get(k, "") for k in fieldnames}
            writer.writerow(clean_row)
        
        return (output.getvalue(), 200, {**headers, 'Content-Type': 'text/csv'})
    except Exception as e:
        return (json.dumps({"error": str(e)}), 500, {**headers, 'Content-Type': 'application/json'})

def handle_manual_update(workspace_id, request_json, headers):
    thread_id = request_json.get("thread_id")
    if not thread_id:
        return (json.dumps({"error": "thread_id is required"}), 400, {**headers, 'Content-Type': 'application/json'})
    
    context_record = get_context_from_firestore(thread_id, workspace_id)
    if not context_record:
        return (json.dumps({"error": "Record not found"}), 404, {**headers, 'Content-Type': 'application/json'})

    new_status = request_json.get("status", context_record.get("status"))
    new_owner = request_json.get("current_owner", context_record.get("current_owner"))
    new_assignee = request_json.get("assignee", context_record.get("assignee"))
    
    new_data = {
        **context_record,
        "status": new_status,
        "current_owner": new_owner,
        "assignee": new_assignee,
        "workspace_id": workspace_id,
        "last_updated": datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    }
    save_to_firestore(new_data)
    return (json.dumps({"success": True, "data": new_data}), 200, {**headers, 'Content-Type': 'application/json'})

def handle_ai_manual_update(workspace_id, request_json, headers):
    thread_id = request_json.get("thread_id")
    new_status = request_json.get("status")
    new_owner = request_json.get("current_owner")

    if not thread_id or not new_status:
        return (json.dumps({"error": "thread_id and status are required"}), 400, {**headers, 'Content-Type': 'application/json'})
    
    context_record = get_context_from_firestore(thread_id, workspace_id)
    if not context_record:
         return (json.dumps({"error": "Record not found"}), 404, {**headers, 'Content-Type': 'application/json'})

    payload = {
        "action": "manual_update",
        "main_goal": context_record.get('main_goal'),
        "current_description": context_record.get('description'),
        "current_status": context_record.get('status'),
        "new_status": new_status
    }
    ai_result = call_agent(payload)
    new_description = context_record.get("description")
    if ai_result:
        new_description = ai_result.get("description", new_description)

    new_data = {
        **context_record,
        "status": new_status,
        "current_owner": new_owner or context_record.get("current_owner"),
        "description": new_description,
        "workspace_id": workspace_id,
        "last_updated": datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    }
    save_to_firestore(new_data)
    return (json.dumps({"success": True, "data": new_data}), 200, {**headers, 'Content-Type': 'application/json'})

def handle_ai_analysis(workspace_id, request_json, headers):
    event = request_json.get("event", {})
    chat_text = event.get("text", "")
    requester = event.get("requester", "")
    system_prompt = request_json.get("system_prompt", "あなたはプロジェクトの会話を分析し、タスクの進捗とボール保持者（次にアクションを起こすべき人）を正確に追跡・抽出するアシスタントです。")
    
    if not chat_text:
        return (json.dumps({"error": "No text found"}), 400, {**headers, 'Content-Type': 'application/json'})

    thread_ts = event.get("thread_ts")
    context_record = get_context_from_firestore(thread_ts, workspace_id) if thread_ts else None
    
    context_str = ""
    if context_record:
        context_str = f"""
<前回の状態>
ボール保持者: {context_record.get('current_owner')}
作業担当者: {context_record.get('assignee')}
ステータス: {context_record.get('status')}
内容: {context_record.get('description')}
期限: {context_record.get('deadline')}
主目的: {context_record.get('main_goal')}
最終更新: {context_record.get('last_updated')}
"""

    payload = {
        "action": "analysis",
        "system_prompt": system_prompt,
        "context_str": context_str,
        "current_time": datetime.now().strftime("%Y-%m-%d %H:%M:%S (%A)"),
        "requester": requester,
        "chat_text": chat_text
    }
    
    result_json = call_agent(payload)
    if not result_json:
        return (json.dumps({"error": "Agent call failed"}), 500, {**headers, 'Content-Type': 'application/json'})

    if result_json and result_json.get("current_owner"):
        new_data = {
            "thread_id": str(event.get("thread_ts", datetime.now().strftime("%Y%m%d%H%M%S"))),
            "channel_id": event.get("channel", "direct"),
            "workspace_id": workspace_id,
            "current_owner": result_json.get("current_owner"),
            "assignee": result_json.get("assignee", context_record.get("assignee", "") if context_record else ""),
            "requester": event.get("requester", "web-user"),
            "status": result_json.get("status", "TASK_REQUESTED"),
            "description": result_json.get("description", ""),
            "deadline": result_json.get("deadline") or (context_record.get("deadline", "") if context_record else ""),
            "main_goal": result_json.get("main_goal", context_record.get("main_goal", "") if context_record else ""),
            "last_updated": datetime.now().strftime("%Y-%m-%d %H:%M:%S")
        }
        save_to_firestore(new_data)

    return (json.dumps(result_json), 200, {**headers, 'Content-Type': 'application/json'})

def handle_user_workspaces(user_id, headers):
    try:
        db = get_firestore_client()
        # ユーザーが参加しているワークスペースを検索
        docs = db.collection(WORKSPACE_COLLECTION).where("members", "array_contains", user_id).stream()
        workspaces = [doc.to_dict().get("workspace_id") or doc.id for doc in docs]
        return (json.dumps({"workspaces": workspaces}), 200, {**headers, 'Content-Type': 'application/json'})
    except Exception as e:
        return (json.dumps({"error": str(e)}), 500, {**headers, 'Content-Type': 'application/json'})

def handle_user_tasks(user_id, headers):
    try:
        db = get_firestore_client()
        # 1. ユーザーが参加しているワークスペースを特定
        ws_docs = db.collection(WORKSPACE_COLLECTION).where("members", "array_contains", user_id).stream()
        workspace_ids = [doc.to_dict().get("workspace_id") or doc.id for doc in ws_docs]
        
        if not workspace_ids:
            return (json.dumps({"tasks": []}), 200, {**headers, 'Content-Type': 'application/json'})
            
        # 2. それらのワークスペースに紐づくタスクを全て取得
        # NOTE: Firestoreの 'in' 制限（最大10件）に注意が必要だが、一旦シンプルに実装
        all_tasks = []
        db = get_firestore_client()
        # 各ワークスペースごとに取得（件数が多い場合は要最適化）
        for ws_id in workspace_ids:
            docs = db.collection(COLLECTION_NAME).where("workspace_id", "==", ws_id).stream()
            for doc in docs:
                all_tasks.append(doc.to_dict())
        
        # 最新順
        all_tasks.sort(key=lambda x: x.get("last_updated", ""), reverse=True)
        
        return (json.dumps({"tasks": all_tasks}), 200, {**headers, 'Content-Type': 'application/json'})
    except Exception as e:
        return (json.dumps({"error": str(e)}), 500, {**headers, 'Content-Type': 'application/json'})

@functions_framework.http
def process_chat_webhook(request):
    """
    HTTPトリガーで実行されるメイン関数
    """
    # CORS対応
    if request.method == 'OPTIONS':
        headers = {
            'Access-Control-Allow-Origin': '*',
            'Access-Control-Allow-Methods': 'POST, GET, OPTIONS',
            'Access-Control-Allow-Headers': 'Content-Type',
            'Access-Control-Max-Age': '3600'
        }
        return ('', 204, headers)

    headers = {'Access-Control-Allow-Origin': '*'}

    if request.method == 'GET':
        workspace_id = request.args.get("workspace_id")
        if not workspace_id:
            return (json.dumps({"error": "workspace_id is required"}), 400, {**headers, 'Content-Type': 'application/json'})
        return handle_csv_export(workspace_id, headers)

    try:
        request_json = request.get_json(silent=True)
        if not request_json:
            return (json.dumps({"error": "Invalid JSON"}), 400, {**headers, 'Content-Type': 'application/json'})

        action = request_json.get("action", "analysis")
        workspace_id = request_json.get("workspace_id")

        if not workspace_id:
            return (json.dumps({"error": "workspace_id is required"}), 400, {**headers, 'Content-Type': 'application/json'})

        if action == "get_workspace":
            ws_info = get_workspace_info(workspace_id)
            if not ws_info:
                ws_info = {"workspace_id": workspace_id, "members": []}
            return (json.dumps(ws_info), 200, {**headers, 'Content-Type': 'application/json'})

        if action == "update_workspace":
            members = request_json.get("members")
            if members is not None:
                save_workspace_info(workspace_id, {
                    "workspace_id": workspace_id,
                    "members": members,
                    "updated_at": datetime.now().strftime("%Y-%m-%d %H:%M:%S")
                })
            return (json.dumps({"success": True}), 200, {**headers, 'Content-Type': 'application/json'})

        if action == "register_user":
            user_id = request_json.get("user_id")
            password = request_json.get("password")
            if not user_id or not password:
                return (json.dumps({"error": "user_id and password are required"}), 400, {**headers, 'Content-Type': 'application/json'})
            
            db = get_firestore_client()
            try:
                if db.collection(USERS_COLLECTION).document(user_id).get().exists:
                    return (json.dumps({"error": "ユーザーIDが既に存在します"}), 409, {**headers, 'Content-Type': 'application/json'})
            except Exception as db_err:
                print(f"Database check error: {db_err}")
                raise db_err

            user_data = {
                "id": str(user_id),
                "name": str(request_json.get("name", user_id)),
                "password": hash_password(password),
                "created_at": datetime.now().strftime("%Y-%m-%d %H:%M:%S")
            }
            save_user(user_data)
            return (json.dumps({"success": True, "user": {"id": user_id, "name": user_data["name"]}}), 200, {**headers, 'Content-Type': 'application/json'})

        if action == "login":
            user_id = request_json.get("user_id")
            password = request_json.get("password")
            if not user_id or not password:
                return (json.dumps({"error": "user_id and password are required"}), 400, {**headers, 'Content-Type': 'application/json'})
            
            db = get_firestore_client()
            doc = db.collection(USERS_COLLECTION).document(user_id).get()
            if not doc.exists:
                return (json.dumps({"error": "User not found"}), 404, {**headers, 'Content-Type': 'application/json'})
            
            user_data = doc.to_dict()
            if verify_password(password, user_data.get("password")):
                return (json.dumps({"success": True, "user": {"id": user_id, "name": user_data.get("name")}}), 200, {**headers, 'Content-Type': 'application/json'})
            else:
                return (json.dumps({"error": "Invalid password"}), 401, {**headers, 'Content-Type': 'application/json'})

        if action == "get_global_users":
            users = get_all_users()
            return (json.dumps({"users": users}), 200, {**headers, 'Content-Type': 'application/json'})

        if action == "manual_update":
            return handle_manual_update(workspace_id, request_json, headers)

        if action == "ai_manual_update":
            return handle_ai_manual_update(workspace_id, request_json, headers)

        if action == "analysis":
            return handle_ai_analysis(workspace_id, request_json, headers)

        if action == "get_user_workspaces":
            user_id = request_json.get("user_id")
            return handle_user_workspaces(user_id, headers)

        if action == "get_user_tasks":
            user_id = request_json.get("user_id")
            return handle_user_tasks(user_id, headers)

        if action == "save_chat_message":
            message = request_json.get("message")
            if not message:
                 return (json.dumps({"error": "message is required"}), 400, {**headers, 'Content-Type': 'application/json'})
            save_chat_message(workspace_id, message)
            return (json.dumps({"success": True}), 200, {**headers, 'Content-Type': 'application/json'})

        if action == "get_chat_messages":
            messages = get_chat_messages(workspace_id)
            return (json.dumps({"messages": messages}), 200, {**headers, 'Content-Type': 'application/json'})

        return (json.dumps({"error": f"Unknown action: {action}"}), 400, {**headers, 'Content-Type': 'application/json'})

    except Exception as e:
        print("CRITICAL ERROR in process_chat_webhook:")
        traceback.print_exc()
        return (json.dumps({"error": str(e)}), 500, {**headers, 'Content-Type': 'application/json'})
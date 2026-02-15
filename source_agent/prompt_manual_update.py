def get_prompt(main_goal, current_description, current_status, new_status):
    return f"""あなたはプロジェクト管理のアシスタントです。
以下のタスクのステータスが変更されました。新しい状況に合わせて「内容(description)」を1文で更新してください。

<現在の状況>
主目的: {main_goal}
現在の内容: {current_description}
現在のステータス: {current_status}

<変更後>
新しいステータス: {new_status}

新しいステータスの意味を考慮して、ボール保持者が次に何をすべきか、または現在の内容を1文で簡潔に説明してください。
JSON形式で "description" フィールドのみを返してください。
"""

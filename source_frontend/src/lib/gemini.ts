export const getGeminiResponse = async (
    prompt: string,
    history: { role: 'user' | 'model'; parts: { text: string }[] }[] = [],
    threadId: string = "",
    requester: string = "",
    workspaceId: string = "default"
) => {
    // Cloud RunのエンドポイントURL (環境変数から取得)
    const CLOUD_RUN_URL = import.meta.env.VITE_CLOUD_RUN_URL;

    if (!CLOUD_RUN_URL) {
        return "Cloud RunのURLが設定されていません。.env ファイルに VITE_CLOUD_RUN_URL を設定してください。";
    }

    try {
        const response = await fetch(CLOUD_RUN_URL, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
            },
            body: JSON.stringify({
                event: {
                    text: prompt,
                    thread_ts: threadId || Date.now().toString(),
                    channel: "web-chat",
                    requester: requester
                },
                history: history,
                workspace_id: workspaceId
            }),
        });

        if (!response.ok) {
            const errorText = await response.text();
            throw new Error(`Server Error: ${errorText}`);
        }

        const data = await response.json();
        return data; // Return full data object to allow caller to handle chat persistence
    } catch (error) {
        console.error("Cloud Run Error:", error);
        throw error;
    }
};

export const saveChatMessage = async (workspaceId: string, message: any) => {
    const CLOUD_RUN_URL = import.meta.env.VITE_CLOUD_RUN_URL;
    if (!CLOUD_RUN_URL) throw new Error('Cloud Run URL not set');

    const response = await fetch(CLOUD_RUN_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "save_chat_message", workspace_id: workspaceId, message: message })
    });

    if (!response.ok) throw new Error('Failed to save chat message');
    return await response.json();
};

export const fetchChatMessages = async (workspaceId: string) => {
    const CLOUD_RUN_URL = import.meta.env.VITE_CLOUD_RUN_URL;
    if (!CLOUD_RUN_URL) throw new Error('Cloud Run URL not set');

    const response = await fetch(CLOUD_RUN_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "get_chat_messages", workspace_id: workspaceId })
    });

    if (!response.ok) throw new Error('Failed to fetch chat messages');
    const data = await response.json();
    return data.messages || [];
};

export const updateTaskStatus = async (
    threadId: string,
    status: string,
    workspaceId: string,
    currentOwner?: string,
    assignee?: string
) => {
    const CLOUD_RUN_URL = import.meta.env.VITE_CLOUD_RUN_URL;

    if (!CLOUD_RUN_URL) {
        throw new Error('Cloud RunのURLが設定されていません。');
    }

    try {
        const response = await fetch(CLOUD_RUN_URL, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
            },
            body: JSON.stringify({
                action: "manual_update",
                thread_id: threadId,
                status: status,
                current_owner: currentOwner,
                assignee: assignee,
                workspace_id: workspaceId
            }),
        });

        if (!response.ok) {
            const errorText = await response.text();
            throw new Error(`Server Error: ${errorText}`);
        }

        return await response.json();
    } catch (error) {
        console.error("Update Task Error:", error);
        throw error;
    }
};

export const updateTaskStatusWithAI = async (
    threadId: string,
    status: string,
    workspaceId: string,
    currentOwner?: string
) => {
    const CLOUD_RUN_URL = import.meta.env.VITE_CLOUD_RUN_URL;

    if (!CLOUD_RUN_URL) {
        throw new Error('Cloud RunのURLが設定されていません。');
    }

    try {
        const response = await fetch(CLOUD_RUN_URL, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
            },
            body: JSON.stringify({
                action: "ai_manual_update",
                thread_id: threadId,
                status: status,
                current_owner: currentOwner,
                workspace_id: workspaceId
            }),
        });

        if (!response.ok) {
            const errorText = await response.text();
            throw new Error(`Server Error: ${errorText}`);
        }

        return await response.json();
    } catch (error) {
        console.error("Update Task AI Error:", error);
        throw error;
    }
};

export const fetchWorkspaceInfo = async (workspaceId: string) => {
    const CLOUD_RUN_URL = import.meta.env.VITE_CLOUD_RUN_URL;
    if (!CLOUD_RUN_URL) throw new Error('Cloud Run URL not set');

    const response = await fetch(CLOUD_RUN_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "get_workspace", workspace_id: workspaceId })
    });

    if (!response.ok) throw new Error('Failed to fetch workspace info');
    return await response.json();
};

export const updateWorkspaceMembers = async (workspaceId: string, members: string[]) => {
    const CLOUD_RUN_URL = import.meta.env.VITE_CLOUD_RUN_URL;
    if (!CLOUD_RUN_URL) throw new Error('Cloud Run URL not set');

    const response = await fetch(CLOUD_RUN_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "update_workspace", workspace_id: workspaceId, members: members })
    });

    if (!response.ok) throw new Error('Failed to update workspace');
    return await response.json();
};

export const registerUser = async (userId: string, name: string, password: string) => {
    const CLOUD_RUN_URL = import.meta.env.VITE_CLOUD_RUN_URL;
    if (!CLOUD_RUN_URL) throw new Error('Cloud Run URL not set');

    const response = await fetch(CLOUD_RUN_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
            action: "register_user",
            workspace_id: "system",
            user_id: userId,
            name: name,
            password: password
        })
    });

    if (!response.ok) throw new Error('Failed to register user');
    return await response.json();
};

export const loginUser = async (userId: string, password: string) => {
    const CLOUD_RUN_URL = import.meta.env.VITE_CLOUD_RUN_URL;
    if (!CLOUD_RUN_URL) throw new Error('Cloud Run URL not set');

    const response = await fetch(CLOUD_RUN_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
            action: "login",
            workspace_id: "system",
            user_id: userId,
            password: password
        })
    });

    if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || 'Failed to login');
    }
    return await response.json();
};

export const fetchGlobalUsers = async () => {
    const CLOUD_RUN_URL = import.meta.env.VITE_CLOUD_RUN_URL;
    if (!CLOUD_RUN_URL) throw new Error('Cloud Run URL not set');

    const response = await fetch(CLOUD_RUN_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
            action: "get_global_users",
            workspace_id: "system"
        })
    });

    if (!response.ok) throw new Error('Failed to fetch global users');
    const data = await response.json();
    return data.users || [];
};

export const fetchUserWorkspaces = async (userId: string) => {
    const CLOUD_RUN_URL = import.meta.env.VITE_CLOUD_RUN_URL;
    if (!CLOUD_RUN_URL) throw new Error('Cloud Run URL not set');

    const response = await fetch(CLOUD_RUN_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
            action: "get_user_workspaces",
            user_id: userId,
            workspace_id: "system"
        })
    });

    if (!response.ok) throw new Error('Failed to fetch user workspaces');
    const data = await response.json();
    return data.workspaces || [];
};

export const fetchUserTasks = async (userId: string) => {
    const CLOUD_RUN_URL = import.meta.env.VITE_CLOUD_RUN_URL;
    if (!CLOUD_RUN_URL) throw new Error('Cloud Run URL not set');

    const response = await fetch(CLOUD_RUN_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
            action: "get_user_tasks",
            user_id: userId,
            workspace_id: "system"
        })
    });

    if (!response.ok) throw new Error('Failed to fetch user tasks');
    const data = await response.json();
    return data.tasks || [];
};

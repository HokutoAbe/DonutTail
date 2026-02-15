export type DbRecord = {
    thread_id: string;
    channel_id: string;
    current_owner: string;
    assignee: string;
    requester: string;
    status: string;
    description: string;
    deadline: string;
    main_goal: string;
    last_updated: string;
    workspace_id: string;
};

export const STATUS_MAP: Record<string, { label: string, color: string, nextOwnerRole?: 'assignee' | 'requester' | 'None' }> = {
    'TASK_REQUESTED': { label: 'タスク依頼中', color: 'status-task-requested', nextOwnerRole: 'assignee' },
    'IN_PROGRESS': { label: '進行中', color: 'status-wip', nextOwnerRole: 'assignee' },
    'REVIEW_REQUESTED': { label: 'レビュー依頼中', color: 'status-review-requested', nextOwnerRole: 'requester' },
    'UNDER_REVIEW': { label: '確認中', color: 'status-under-review', nextOwnerRole: 'requester' },
    'DONE': { label: '完了', color: 'status-done', nextOwnerRole: 'None' },
};

export const BOARD_STATUSES = ['TASK_REQUESTED', 'IN_PROGRESS', 'REVIEW_REQUESTED', 'UNDER_REVIEW', 'DONE'];

export const getStatusLabel = (status: string | undefined) => {
    if (!status) return '-';
    const s = status.toUpperCase();
    return STATUS_MAP[s]?.label || s;
};

export const getStatusColor = (status: string | undefined) => {
    if (!status) return 'status-default';
    const s = status.toUpperCase();
    return STATUS_MAP[s]?.color || 'status-default';
};

export const calculateCurrentOwner = (status: string, initialRequester: string, assignee: string): string => {
    const s = status.toUpperCase();
    const config = STATUS_MAP[s];
    if (!config || !config.nextOwnerRole) return "None";

    if (config.nextOwnerRole === 'assignee') {
        return assignee || "None";
    }
    if (config.nextOwnerRole === 'requester') {
        return initialRequester;
    }
    if (config.nextOwnerRole === 'None') {
        return "None";
    }
    return "None";
};

import { useEffect, useState, useMemo } from 'react';
import { SquareKanbanDashed, AlertCircle, RefreshCw, ChevronDown, LayoutGrid, Trello, Settings2, Sparkles, List } from 'lucide-react';
import { updateTaskStatusWithAI, updateTaskStatus, saveChatMessage, fetchWorkspaceInfo } from '../lib/gemini';
import { useTasks } from '../contexts/TaskContext';
import './DatabaseView.css';

import { DbRecord, BOARD_STATUSES, getStatusLabel, getStatusColor, calculateCurrentOwner } from './database/constants';
import { TaskCard } from './database/TaskCard';
import { ListRow } from './database/ListRow';
import { TaskDetail } from './database/TaskDetail';
import { getStatusActions } from './database/actions';


interface DatabaseViewProps {
    currentUser: string;
    sidebarFilter?: 'all' | 'my-ball' | 'involved';
    workspaceId?: string;
    workspaceUsers?: string[];
    userMap?: Record<string, string>;
    isGlobal?: boolean;
    participatingWorkspaces?: string[];
}

export function DatabaseView({
    currentUser,
    sidebarFilter = 'all',
    workspaceId,
    workspaceUsers = [],
    userMap = {},
    isGlobal = false,
    participatingWorkspaces = []
}: DatabaseViewProps) {
    const { tasks: data, isRefreshing, error: fetchError, refreshTasks } = useTasks();
    const [mutationError, setMutationError] = useState<string | null>(null);
    const [selectedOwner] = useState<string>('All');
    const [viewMode, setViewMode] = useState<'grid' | 'board' | 'person' | 'list'>('grid');
    const [selectedTid, setSelectedTid] = useState<string | null>(null);
    const [draggingTid, setDraggingTid] = useState<string | null>(null);
    const [dropTargetStatus, setDropTargetStatus] = useState<string | null>(null);
    const [activeMenuId, setActiveMenuId] = useState<string | null>(null);
    const [localWorkspaceUsers, setLocalWorkspaceUsers] = useState<string[]>(workspaceUsers);
    const [showDisplaySettings, setShowDisplaySettings] = useState(false);
    const [visibleFields, setVisibleFields] = useState({
        main_goal: true,
        ownership: true,
        description: true,
        deadline: true,
        timestamp: true,
        history: true
    });


    const handleTaskMove = async (tid: string, newStatus: string) => {
        setMutationError(null);
        try {
            // Find the task to get context
            const task = groupedData.find(g => (g.latest.thread_id || 'unknown') === tid);
            if (!task) return;

            // If status hasn't changed, do nothing
            if (task.latest.status.toUpperCase() === newStatus.toUpperCase()) {
                return;
            }

            // Determine new owner based on status flow
            const newOwner = calculateCurrentOwner(newStatus, task.initialRequester, task.latest.assignee);

            const targetWs = isGlobal ? task.latest.workspace_id : workspaceId!;
            if (!targetWs) throw new Error("Target workspace ID not found");

            // Validate transition
            const allowedActions = getStatusActions(task.latest, currentUser, task.initialRequester);
            const isValid = allowedActions.some(a => a.targetStatus.toUpperCase() === newStatus.toUpperCase());

            if (!isValid) {
                console.warn(`Transition to ${newStatus} not allowed for current owner ${currentUser}`);
                return; // Silently ignore or show error
            }

            const result = await updateTaskStatusWithAI(tid, newStatus, targetWs, newOwner);

            // Sync with Chat (Conversation) via Firestore
            if (result && result.success) {
                const systemMsg = {
                    id: `sys-${Date.now()}`,
                    role: 'bot',
                    content: `【自動更新】ステータスを変更しました：${newStatus}\n${result.data.description}`,
                    timestamp: new Date().toISOString(),
                    channelId: 'main_channel',
                    parentId: tid
                };

                await saveChatMessage(targetWs, systemMsg);
            }

            refreshTasks(workspaceId, isGlobal, currentUser);
        } catch (err) {
            setMutationError(err instanceof Error ? err.message : 'ステータスの更新に失敗しました');
        }
    };

    const handleUpdateAssignee = async (tid: string, newAssignee: string) => {
        setMutationError(null);
        try {
            const task = groupedData.find(g => (g.latest.thread_id || 'unknown') === tid);
            if (!task) return;

            const targetWs = isGlobal ? task.latest.workspace_id : workspaceId!;
            const newOwner = calculateCurrentOwner(task.latest.status, task.initialRequester, newAssignee);
            await updateTaskStatus(tid, task.latest.status, targetWs, newOwner, newAssignee);
            refreshTasks(workspaceId, isGlobal, currentUser);
        } catch (err) {
            setMutationError(err instanceof Error ? err.message : '担当者の更新に失敗しました');
        }
    };

    const onDragStart = (e: React.DragEvent, tid: string) => {
        setDraggingTid(tid);
        e.dataTransfer.setData('text/plain', tid);
        e.dataTransfer.effectAllowed = 'move';

        // Add a slight delay to the dragging class to avoid visual glitch during drag start
        setTimeout(() => {
            const el = document.getElementById(`card-${tid}`);
            if (el) el.classList.add('is-dragging');
        }, 0);
    };

    const onDragEnd = (_e: React.DragEvent, tid: string) => {
        setDraggingTid(null);
        setDropTargetStatus(null);
        const el = document.getElementById(`card-${tid}`);
        if (el) el.classList.remove('is-dragging');
    };

    const onDragOver = (e: React.DragEvent, status: string) => {
        e.preventDefault();
        e.dataTransfer.dropEffect = 'move';
        if (dropTargetStatus !== status) {
            setDropTargetStatus(status);
        }
    };

    const onDrop = (e: React.DragEvent, status: string) => {
        e.preventDefault();
        const tid = e.dataTransfer.getData('text/plain');
        if (tid) {
            handleTaskMove(tid, status);
        }
        setDropTargetStatus(null);
    };

    useEffect(() => {
        refreshTasks(workspaceId, isGlobal, currentUser, participatingWorkspaces);
    }, [workspaceId, isGlobal, currentUser, participatingWorkspaces, refreshTasks]);


    const groupedData = useMemo(() => {
        // thread_idごとにグループ化し、最新の1行を代表（カレント）とする
        const groups = new Map<string, { latest: DbRecord, history: DbRecord[], initialRequester: string }>();

        // データを日時順にソート（古い順に処理して最後が最新になるようにするか、単に最後を見つける）
        const chronological = [...data].sort((a, b) =>
            new Date(a.last_updated).getTime() - new Date(b.last_updated).getTime()
        );

        chronological.forEach(record => {
            const tid = record.thread_id || 'unknown';
            if (!groups.has(tid)) {
                groups.set(tid, { latest: record, history: [], initialRequester: record.requester });
            } else {
                const group = groups.get(tid)!;
                group.history.push(group.latest); // 前の状態を履歴へ
                group.latest = record;           // 最新を更新
            }
        });

        return Array.from(groups.values()).sort((a, b) =>
            new Date(b.latest.last_updated).getTime() - new Date(a.latest.last_updated).getTime()
        );
    }, [data]);

    const filteredData = useMemo(() => {
        let base = groupedData;

        // 1. Sidebar filter (Priority)
        if (sidebarFilter === 'my-ball') {
            base = base.filter(item => item.latest.current_owner === currentUser);
        } else if (sidebarFilter === 'involved') {
            base = base.filter(item =>
                item.latest.current_owner === currentUser ||
                item.latest.assignee === currentUser ||
                item.initialRequester === currentUser
            );
        }

        // 2. Internal View Controls (backward compatibility/internal filter)
        if (viewMode === 'person') {
            return base.filter(item => item.latest.current_owner === currentUser);
        }
        if (selectedOwner === 'All') return base;
        return base.filter(item => item.latest.current_owner === selectedOwner);
    }, [groupedData, selectedOwner, viewMode, currentUser, sidebarFilter]);



    const boardColumns = useMemo(() => {
        const statuses = BOARD_STATUSES;
        const groups: Record<string, typeof filteredData> = {};

        statuses.forEach(s => groups[s] = []);
        groups['OTHERS'] = [];

        filteredData.forEach(item => {
            let s = item.latest.status.toUpperCase();
            if (statuses.includes(s)) {
                groups[s].push(item);
            } else {
                groups['OTHERS'].push(item);
            }
        });

        return [...statuses, 'OTHERS'].map(s => ({
            id: s,
            title: s === 'OTHERS' ? 'その他' : getStatusLabel(s),
            items: groups[s]
        })).filter(col => col.items.length > 0 || statuses.includes(col.id)); // Show main columns even if empty
    }, [filteredData]);

    const [expandedCards, setExpandedCards] = useState<Set<string>>(new Set());

    const toggleField = (field: keyof typeof visibleFields) => {
        setVisibleFields(prev => ({ ...prev, [field]: !prev[field] }));
    };

    const toggleExpand = (tid: string) => {
        const next = new Set(expandedCards);
        if (next.has(tid)) next.delete(tid);
        else next.add(tid);
        setExpandedCards(next);
    };

    const selectedTask = useMemo(() => {
        if (!selectedTid) return null;
        return groupedData.find(g => (g.latest.thread_id || 'unknown') === selectedTid);
    }, [selectedTid, groupedData]);

    // Update local workspace users for detail view
    useEffect(() => {
        if (!selectedTid || !selectedTask) {
            setLocalWorkspaceUsers(workspaceUsers);
            return;
        }

        const tidWs = selectedTask.latest.workspace_id;
        if (!tidWs) {
            setLocalWorkspaceUsers(workspaceUsers);
            return;
        }

        // If we are in a specific workspace board and the task belongs to it, we already have the users
        if (!isGlobal && tidWs === workspaceId) {
            setLocalWorkspaceUsers(workspaceUsers);
            return;
        }

        // Otherwise (Global view or task from different WS), fetch specifically
        const loadMembers = async () => {
            try {
                const info = await fetchWorkspaceInfo(tidWs);
                if (info && info.members) {
                    setLocalWorkspaceUsers(info.members);
                }
            } catch (err) {
                console.error("Failed to fetch workspace members for detail view:", err);
                setLocalWorkspaceUsers([]); // Fallback
            }
        };
        loadMembers();
    }, [selectedTid, selectedTask?.latest.workspace_id, isGlobal, workspaceId, workspaceUsers]);








    if (fetchError) {
        return (
            <div className="error-container">
                <AlertCircle size={24} />
                <p>{fetchError}</p>
                <button onClick={() => refreshTasks(workspaceId, isGlobal, currentUser)} className="retry-btn">再試行</button>
            </div>
        );
    }

    if (isRefreshing && data.length === 0) {
        return (
            <div className="db-loading">
                <RefreshCw size={48} className="spinning" />
                <p>タスクを読み込み中...</p>
            </div>
        );
    }

    if (selectedTid && selectedTask) {
        return (
            <TaskDetail
                task={selectedTask}
                currentUser={currentUser}
                setSelectedTid={setSelectedTid}
                workspaceUsers={localWorkspaceUsers}
                userMap={userMap}
                handleUpdateAssignee={handleUpdateAssignee}
                handleTaskMove={handleTaskMove}
                mutationError={mutationError}
                setMutationError={setMutationError}
            />
        );
    }


    return (
        <div className="database-wrapper">
            <div className="db-header">
                <div className="db-title-area">
                    <SquareKanbanDashed size={24} className="db-icon" />
                    <h2>{isGlobal ? "全体ボード" : `プロジェクトボード: #${workspaceId}`}</h2>
                </div>
                {mutationError && (
                    <div className="mutation-error-banner">
                        <AlertCircle size={16} />
                        <span>{mutationError}</span>
                        <button onClick={() => setMutationError(null)}>×</button>
                    </div>
                )}

                <div className="db-controls">
                    <div className="display-settings-wrapper">
                        <button
                            className={`settings-btn ${showDisplaySettings ? 'active' : ''}`}
                            onClick={() => setShowDisplaySettings(!showDisplaySettings)}
                            title="フィルターと表示設定"
                        >
                            <Settings2 size={18} />
                            <span>設定</span>
                            <ChevronDown size={14} className={`chevron-icon ${showDisplaySettings ? 'rotate' : ''}`} />
                        </button>

                        {showDisplaySettings && (
                            <div className="display-settings-dropdown">
                                <div className="settings-header" style={{ marginTop: '1rem' }}>表示項目</div>
                                <div className="settings-list">
                                    {Object.entries(visibleFields).map(([key, value]) => (
                                        <label key={key} className="settings-item">
                                            <input
                                                type="checkbox"
                                                checked={value}
                                                onChange={() => toggleField(key as keyof typeof visibleFields)}
                                            />
                                            <span className="capitalize">
                                                {key === 'main_goal' ? '目的/タイトル' :
                                                    key === 'ownership' ? 'ボールの所在' :
                                                        key === 'description' ? '内容' :
                                                            key === 'deadline' ? '期限' :
                                                                key === 'timestamp' ? '最終更新' :
                                                                    key === 'history' ? '履歴' : key}
                                            </span>
                                        </label>
                                    ))}
                                </div>
                            </div>
                        )}
                    </div>

                    <div className="view-switcher">
                        <button
                            className={`view-btn ${viewMode === 'grid' ? 'active' : ''}`}
                            onClick={() => setViewMode('grid')}
                            title="グリッド表示"
                        >
                            <LayoutGrid size={18} />
                        </button>
                        <button
                            className={`view-btn ${viewMode === 'board' ? 'active' : ''}`}
                            onClick={() => setViewMode('board')}
                            title="ボード表示"
                        >
                            <Trello size={18} />
                        </button>
                        <button
                            className={`view-btn ${viewMode === 'list' ? 'active' : ''}`}
                            onClick={() => setViewMode('list')}
                            title="リスト表示"
                        >
                            <List size={18} />
                        </button>
                    </div>


                    <button
                        className={`refresh-btn ${isRefreshing ? 'spinning' : ''}`}
                        onClick={() => refreshTasks(workspaceId, isGlobal, currentUser)}
                        disabled={isRefreshing}
                    >
                        <RefreshCw size={18} />
                    </button>

                    <span className="record-count">{filteredData.length} 件</span>
                </div>
            </div>

            {viewMode === 'person' && (
                <div className="dashboard-summary">
                    <div className="summary-card primary">
                        <span className="summary-label">あなたがボールを持っているチャット:</span>
                        <span className="summary-value">{filteredData.length}</span>
                        <span className="summary-unit">件</span>
                    </div>
                </div>
            )}

            {viewMode === 'list' ? (
                <div className="db-list-container">
                    <div className="list-view-header">
                        <div className="col-status">ステータス</div>
                        <div className="col-goal">目的</div>
                        <div className="col-description">内容</div>
                        <div className="col-ownership">ボールの所在</div>
                        <div className="col-deadline">期限</div>
                        <div className="col-actions"></div>
                    </div>
                    {filteredData.length > 0 ? (
                        <div className="list-view-body">
                            {filteredData.map((row, index) => (
                                <ListRow
                                    key={row.latest.thread_id || index}
                                    row={row}
                                    currentUser={currentUser}
                                    setSelectedTid={setSelectedTid}
                                    activeMenuId={activeMenuId}
                                    setActiveMenuId={setActiveMenuId}
                                    handleTaskMove={handleTaskMove}
                                    userMap={userMap}
                                    showWorkspace={isGlobal}
                                />
                            ))}
                        </div>

                    ) : (
                        <div className="empty-dashboard-msg">
                            <Sparkles size={48} className="empty-icon" />
                            <p>タスクが見つかりませんでした。</p>
                        </div>
                    )}
                </div>
            ) : viewMode === 'grid' || viewMode === 'person' ? (
                <div className={`db-grid ${viewMode === 'person' ? 'dashboard-grid' : ''}`}>
                    {filteredData.length > 0 ? (
                        filteredData.map((row, index) => (
                            <TaskCard
                                key={row.latest.thread_id || index}
                                row={row}
                                currentUser={currentUser}
                                viewMode={viewMode}
                                visibleFields={visibleFields}
                                isExpanded={expandedCards.has(row.latest.thread_id || `idx-${index}`)}
                                isDragging={draggingTid === (row.latest.thread_id || `idx-${index}`)}
                                toggleExpand={toggleExpand}
                                setSelectedTid={setSelectedTid}
                                onDragStart={onDragStart}
                                onDragEnd={onDragEnd}
                                handleTaskMove={handleTaskMove}
                                activeMenuId={activeMenuId}
                                setActiveMenuId={setActiveMenuId}
                                userMap={userMap}
                                showWorkspace={isGlobal}
                            />
                        ))
                    ) : (

                        <div className="empty-dashboard-msg">
                            <Sparkles size={48} className="empty-icon" />
                            <p>タスクが見つかりませんでした。</p>
                        </div>
                    )}
                </div>
            ) : (
                <div className="db-board">
                    {boardColumns.map(column => (
                        <div
                            key={column.id}
                            className={`board-column ${dropTargetStatus === column.id ? 'is-drop-target' : ''}`}
                            onDragOver={(e) => onDragOver(e, column.id)}
                            onDrop={(e) => onDrop(e, column.id)}
                            onDragLeave={() => setDropTargetStatus(null)}
                        >
                            <div className={`column-header ${getStatusColor(column.id)}`}>
                                <div className="column-title-group">
                                    <span className="column-title">{column.title}</span>
                                    <span className="column-count">{column.items.length}</span>
                                </div>
                            </div>
                            <div className="column-cards">
                                {column.items.map((row, index) => (
                                    <TaskCard
                                        key={row.latest.thread_id || index}
                                        row={row}
                                        currentUser={currentUser}
                                        viewMode={viewMode}
                                        visibleFields={visibleFields}
                                        isExpanded={expandedCards.has(row.latest.thread_id || `idx-${index}`)}
                                        isDragging={draggingTid === (row.latest.thread_id || `idx-${index}`)}
                                        toggleExpand={toggleExpand}
                                        setSelectedTid={setSelectedTid}
                                        onDragStart={onDragStart}
                                        onDragEnd={onDragEnd}
                                        handleTaskMove={handleTaskMove}
                                        activeMenuId={activeMenuId}
                                        setActiveMenuId={setActiveMenuId}
                                        userMap={userMap}
                                        showWorkspace={isGlobal}
                                    />
                                ))}
                                {column.items.length === 0 && (

                                    <div className="empty-column-msg">タスクなし</div>
                                )}
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );


}

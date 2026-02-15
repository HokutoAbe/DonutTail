import React from 'react';
import { Clock, ChevronUp, ChevronDown, Calendar } from 'lucide-react';
import { DbRecord, getStatusColor } from './constants';
import { StatusBadge } from './StatusBadge';
import { TaskMenu } from './TaskMenu';
import { BallOwnership } from './BallOwnership';

interface TaskCardProps {
    row: { latest: DbRecord, history: DbRecord[], initialRequester: string };
    currentUser: string;
    viewMode: string;
    visibleFields: any;
    isExpanded: boolean;
    isDragging: boolean;
    toggleExpand: (tid: string) => void;
    setSelectedTid: (tid: string) => void;
    onDragStart: (e: React.DragEvent, tid: string) => void;
    onDragEnd: (e: React.DragEvent, tid: string) => void;
    handleTaskMove: (tid: string, status: string) => void;
    activeMenuId: string | null;
    setActiveMenuId: (id: string | null) => void;
    userMap?: Record<string, string>;
    showWorkspace?: boolean;
}

export const TaskCard = ({
    row,
    currentUser,
    viewMode,
    visibleFields,
    isExpanded,
    isDragging,
    toggleExpand,
    setSelectedTid,
    onDragStart,
    onDragEnd,
    handleTaskMove,
    activeMenuId,
    setActiveMenuId,
    userMap = {},
    showWorkspace = false
}: TaskCardProps) => {
    const latest = row.latest;
    const tid = latest.thread_id || 'unknown';
    const canDrag = latest.current_owner === currentUser;

    return (
        <div
            id={`card-${tid}`}
            className={`task-card ${isExpanded ? 'expanded' : ''} ${isDragging ? 'is-dragging' : ''} ${!canDrag ? 'not-owned' : ''} ${activeMenuId === tid ? 'menu-active' : ''}`}
            onClick={() => setSelectedTid(tid)}
            draggable={canDrag}
            onDragStart={(e) => onDragStart(e, tid)}
            onDragEnd={(e) => onDragEnd(e, tid)}
        >
            {(visibleFields.main_goal || viewMode === 'grid' || viewMode === 'person') && (
                <div className="card-header">
                    <div className="card-actions">
                        {(viewMode === 'grid' || viewMode === 'person') && (
                            <StatusBadge status={latest.status} />
                        )}
                        <TaskMenu
                            tid={tid}
                            latest={latest}
                            currentUser={currentUser}
                            activeMenuId={activeMenuId}
                            setActiveMenuId={setActiveMenuId}
                            handleTaskMove={handleTaskMove}
                            setSelectedTid={setSelectedTid}
                            initialRequester={row.initialRequester}
                        />
                    </div>
                    <h3 className="main-goal-title">
                        {visibleFields.main_goal ? (latest.main_goal || '名称未設定プロジェクト') : 'プロジェクト'}
                    </h3>
                </div>
            )}

            <div className="card-body">
                {visibleFields.ownership && (
                    <BallOwnership
                        latest={latest}
                        initialRequester={row.initialRequester}
                        currentUser={currentUser}
                        userMap={userMap}
                    />
                )}

                {visibleFields.description && (
                    <div className="current-task">
                        {latest.description}
                    </div>
                )}

                {visibleFields.history && row.history.length > 0 && (
                    <div className="history-toggle-area" onClick={(e) => e.stopPropagation()}>
                        <button className="history-toggle-btn" onClick={() => toggleExpand(tid)}>
                            <div className="history-btn-content">
                                <div className="history-label">
                                    <Clock size={14} />
                                    <span>履歴 ({row.history.length})</span>
                                </div>
                                {isExpanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                            </div>
                        </button>

                        {isExpanded && (
                            <div className="history-list">
                                {[...row.history].reverse().map((h, i) => (
                                    <div key={i} className="history-item">
                                        <div className="history-item-header">
                                            <span className={`status-dot ${getStatusColor(h.status)}`}></span>
                                            <span className="history-date">{h.last_updated}</span>
                                        </div>
                                        <div className="history-desc">{h.description}</div>
                                        <div className="history-owner">Owner: {h.current_owner}</div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                )}
            </div>

            {(visibleFields.deadline || visibleFields.timestamp || showWorkspace) && (
                <div className="card-footer">
                    <div className="footer-meta">
                        {visibleFields.deadline && (
                            <div className="deadline-badge">
                                <Calendar size={14} />
                                <span>{latest.deadline || '期限なし'}</span>
                            </div>
                        )}
                        {visibleFields.timestamp && (
                            <div className="timestamp">
                                <Clock size={14} style={{ marginRight: '4px', verticalAlign: 'middle' }} />
                                {latest.last_updated}
                            </div>
                        )}
                    </div>
                    {showWorkspace && (
                        <div className="workspace-tag">
                            <span className="ws-name">{latest.workspace_id}</span>
                        </div>
                    )}
                </div>
            )}
        </div>
    );
};

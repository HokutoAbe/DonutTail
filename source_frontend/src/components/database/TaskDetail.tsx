import { ArrowLeft, Calendar, Clock, AlertCircle } from 'lucide-react';
import { DbRecord, getStatusColor, getStatusLabel } from './constants';
import { StatusBadge } from './StatusBadge';
import { getStatusActions } from './actions';
import { BallOwnership } from './BallOwnership';

interface TaskDetailProps {
    task: { latest: DbRecord, history: DbRecord[], initialRequester: string };
    currentUser: string;
    setSelectedTid: (tid: string | null) => void;
    workspaceUsers?: string[];
    userMap?: Record<string, string>;
    handleUpdateAssignee?: (tid: string, assignee: string) => void;
    handleTaskMove?: (tid: string, status: string) => void;
    mutationError?: string | null;
    setMutationError?: (error: string | null) => void;
}

export const TaskDetail = ({
    task,
    currentUser,
    setSelectedTid,
    workspaceUsers = [],
    userMap = {},
    handleUpdateAssignee,
    handleTaskMove,
    mutationError,
    setMutationError
}: TaskDetailProps) => {
    const { latest, history } = task;
    const actions = getStatusActions(latest, currentUser, task.initialRequester);
    const allEvents = [...history, latest].sort((a, b) =>
        new Date(b.last_updated).getTime() - new Date(a.last_updated).getTime()
    );

    return (
        <div className="detail-view-container">
            <header className="detail-header">
                <button className="back-btn" onClick={() => setSelectedTid(null)}>
                    <ArrowLeft size={20} />
                    ボードに戻る
                </button>
                {mutationError && (
                    <div className="mutation-error-banner" style={{ marginLeft: '1rem' }}>
                        <AlertCircle size={16} />
                        <span>{mutationError}</span>
                        <button onClick={() => setMutationError?.(null)}>×</button>
                    </div>
                )}
            </header>

            <div className="detail-content">
                <section className="detail-main-section">
                    <div className="detail-card-hero">
                        <div className="hero-header">
                            <div className="hero-status-group">
                                <StatusBadge status={latest.status} isLarge={true} />
                                <h1 className="hero-title">{latest.main_goal || '名称未設定プロジェクト'}</h1>
                            </div>

                            {actions.length > 0 && (
                                <div className="detail-status-actions">
                                    {actions.map(action => (
                                        <button
                                            key={action.label}
                                            className="detail-action-btn"
                                            onClick={() => handleTaskMove?.(latest.thread_id, action.targetStatus)}
                                        >
                                            {action.icon}
                                            <span>{action.label}</span>
                                        </button>
                                    ))}
                                </div>
                            )}
                        </div>

                        <BallOwnership
                            variant="detail"
                            latest={latest}
                            initialRequester={task.initialRequester}
                            currentUser={currentUser}
                            userMap={userMap}
                            workspaceUsers={workspaceUsers}
                            onUpdateAssignee={handleUpdateAssignee}
                        />

                        <div className="detail-description-box">
                            <span className="label">最新のステータス要約</span>
                            <p className="description-text">{latest.description}</p>
                        </div>

                        <div className="detail-metadata-grid">
                            <div className="meta-item">
                                <Calendar size={18} />
                                <div>
                                    <span className="label">期限</span>
                                    <span className="value">{latest.deadline || '設定なし'}</span>
                                </div>
                            </div>
                            <div className="meta-item">
                                <Clock size={18} />
                                <div>
                                    <span className="label">最終更新</span>
                                    <span className="value">{latest.last_updated}</span>
                                </div>
                            </div>
                        </div>
                    </div>
                </section>

                <aside className="detail-sidebar">
                    <h2 className="sidebar-title">
                        <Clock size={20} />
                        タスクタイムライン
                    </h2>
                    <div className="timeline-container">
                        {allEvents.map((event, i) => (
                            <div key={i} className={`timeline-event ${i === 0 ? 'active' : ''}`}>
                                <div className="event-marker">
                                    <div className={`status-dot ${getStatusColor(event.status)}`}></div>
                                    {i < allEvents.length - 1 && <div className="line"></div>}
                                </div>
                                <div className="event-content">
                                    <div className="event-header">
                                        <span className="event-date">{event.last_updated}</span>
                                        <span className="event-status">{getStatusLabel(event.status)}</span>
                                    </div>
                                    <p className="event-desc">{event.description}</p>
                                    <div className="event-footer">
                                        ボール保持者: <span className="highlight-name">{userMap[event.current_owner] || event.current_owner}</span>
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                </aside>
            </div>
        </div>
    );
};

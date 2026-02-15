
import { DbRecord } from './constants';

interface BallOwnershipProps {
    latest: DbRecord;
    initialRequester: string;
    currentUser: string;
    variant?: 'card' | 'detail' | 'list';
    userMap?: Record<string, string>;
    workspaceUsers?: string[];
    onUpdateAssignee?: (tid: string, userId: string) => void;
}

export const BallOwnership = ({
    latest,
    initialRequester,
    currentUser,
    variant = 'card',
    userMap = {},
    workspaceUsers = [],
    onUpdateAssignee
}: BallOwnershipProps) => {
    const getDisplayName = (id: string) => userMap[id] || id;
    const status = latest.status.toUpperCase();
    const isTaskReq = status === 'TASK_REQUESTED';
    const isReviewReq = status === 'REVIEW_REQUESTED';
    const isTransition = isTaskReq || isReviewReq;
    const ballIcon = '🏐';

    if (variant === 'list') {
        return (
            <div className="list-ownership-text">
                <span className={`owner-name ${latest.current_owner === initialRequester ? 'has-ball' : ''} ${initialRequester === currentUser ? 'is-me' : ''}`}>
                    {getDisplayName(initialRequester)}
                    {latest.current_owner === initialRequester && <span className="ball-suffix">{ballIcon}</span>}
                </span>
                {isTransition ? (
                    <span className="name-connector">{isTaskReq ? '➔' : '←'}</span>
                ) : (
                    <span className="name-connector-spacer"></span>
                )}
                <span className={`owner-name ${latest.current_owner === latest.assignee ? 'has-ball' : ''} ${latest.assignee === currentUser ? 'is-me' : ''}`}>
                    {getDisplayName(latest.assignee || '未割り当て')}
                    {latest.current_owner === latest.assignee && <span className="ball-suffix">{ballIcon}</span>}
                </span>
            </div>
        );
    }

    if (variant === 'detail') {
        return (
            <div className="detail-ownership-grid">
                <div className={`owner-node`}>
                    <div className={`avatar-large ${latest.current_owner === initialRequester ? 'active' : ''}`}>
                        {initialRequester[0].toUpperCase()}
                    </div>
                    <span className="label">依頼者</span>
                    <span className={`name ${initialRequester === currentUser ? 'is-me' : (isTransition && initialRequester === currentUser) ? 'involved' : ''}`}>{getDisplayName(initialRequester)}</span>
                    <div className="ball-slot">
                        {latest.current_owner === initialRequester && !isTransition && ballIcon}
                    </div>
                </div>

                <div className="detail-connector">
                    <div className="arrow">
                        {isTaskReq && '➔'}
                        {isReviewReq && '←'}
                    </div>
                    <div className="ball-transition">{isTransition ? ballIcon : ''}</div>
                </div>

                <div className={`owner-node`}>
                    <div className={`avatar-large worker ${latest.current_owner === latest.assignee ? 'active' : ''}`}>
                        {latest.assignee ? latest.assignee[0].toUpperCase() : '?'}
                    </div>
                    <span className="label">担当者 👤</span>
                    <div className="name-select-wrapper">
                        <select
                            className="assignee-select-minimal"
                            value={latest.assignee || ''}
                            onChange={(e) => onUpdateAssignee?.(latest.thread_id, e.target.value)}
                        >
                            <option value="">未設定</option>
                            {workspaceUsers.map(userId => (
                                <option key={userId} value={userId}>{userMap[userId] || userId}</option>
                            ))}
                        </select>
                    </div>
                    <div className="ball-slot">
                        {latest.current_owner === latest.assignee && !isTransition && ballIcon}
                    </div>
                </div>
            </div>
        );
    }

    // Default: 'card'
    return (
        <div className="ownership-section-v3">
            <div className="owner-row">
                <div className={`owner-item ${latest.current_owner === initialRequester ? 'has-ball' : ''} ${isTaskReq ? 'is-waiting' : ''}`}>
                    <span className="label">依頼者</span>
                    <span className={`name ${initialRequester === currentUser ? 'is-me' : ''}`}>{getDisplayName(initialRequester)}</span>
                    <div className="ball-slot">{latest.current_owner === initialRequester && !isTransition ? ballIcon : ''}</div>
                </div>

                <div className="owner-connector">
                    <div className="arrow-icon">
                        {isTaskReq && '➔'}
                        {isReviewReq && '←'}
                    </div>
                    <div className="ball-slot">{isTransition ? ballIcon : ''}</div>
                </div>

                <div className={`owner-item ${latest.current_owner === latest.assignee ? 'has-ball' : ''} ${isReviewReq ? 'is-waiting' : ''}`}>
                    <span className="label">担当者 👤</span>
                    <span className={`name ${latest.assignee === currentUser ? 'is-me' : ''}`}>{latest.assignee ? getDisplayName(latest.assignee) : '未割り当て'}</span>
                    <div className="ball-slot">{latest.current_owner === latest.assignee && !isTransition ? ballIcon : ''}</div>
                </div>
            </div>
        </div>
    );
};

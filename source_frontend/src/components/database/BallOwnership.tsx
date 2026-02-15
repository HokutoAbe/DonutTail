
import { DbRecord } from './constants';

interface BallOwnershipProps {
    latest: DbRecord;
    initialRequester: string;
    currentUser: string;
    variant?: 'card' | 'detail' | 'list';
}

export const BallOwnership = ({
    latest,
    initialRequester,
    currentUser,
    variant = 'card'
}: BallOwnershipProps) => {
    const status = latest.status.toUpperCase();
    const isTaskReq = status === 'TASK_REQUESTED';
    const isReviewReq = status === 'REVIEW_REQUESTED';
    const isTransition = isTaskReq || isReviewReq;
    const ballIcon = '🏐';

    if (variant === 'list') {
        return (
            <div className="list-ownership-text">
                <span className={`owner-name ${latest.current_owner === initialRequester ? 'has-ball' : ''} ${initialRequester === currentUser ? 'is-me' : ''}`}>
                    {initialRequester}
                    {latest.current_owner === initialRequester && <span className="ball-suffix">{ballIcon}</span>}
                </span>
                {isTransition ? (
                    <span className="name-connector">{isTaskReq ? '➔' : '←'}</span>
                ) : (
                    <span className="name-connector-spacer"></span>
                )}
                <span className={`owner-name ${latest.current_owner === latest.assignee ? 'has-ball' : ''} ${latest.assignee === currentUser ? 'is-me' : ''}`}>
                    {latest.assignee || '未割り当て'}
                    {latest.current_owner === latest.assignee && <span className="ball-suffix">{ballIcon}</span>}
                </span>
            </div>
        );
    }

    if (variant === 'detail') {
        return (
            <div className="detail-ownership-grid">
                <div className={`owner-node ${latest.current_owner === initialRequester ? 'highlighted' : ''} ${isTaskReq ? 'waiting' : ''} ${(initialRequester === currentUser || (isTransition && initialRequester === currentUser)) ? 'involved' : ''} ${initialRequester === currentUser ? 'is-me' : ''}`}>
                    <div className={`avatar-large ${latest.current_owner === initialRequester ? 'active' : ''} ${initialRequester === currentUser ? 'me' : ''}`}>
                        {initialRequester[0].toUpperCase()}
                    </div>
                    <span className="label">依頼者</span>
                    <span className={`name ${initialRequester === currentUser ? 'mention mention-me' : ''}`}>{initialRequester}</span>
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

                <div className={`owner-node ${latest.current_owner === latest.assignee ? 'highlighted' : ''} ${isReviewReq ? 'waiting' : ''} ${(latest.assignee === currentUser || (isTransition && latest.assignee === currentUser)) ? 'involved' : ''} ${latest.assignee === currentUser ? 'is-me' : ''}`}>
                    <div className={`avatar-large worker ${latest.current_owner === latest.assignee ? 'active' : ''} ${latest.assignee === currentUser ? 'me' : ''}`}>
                        {latest.assignee ? latest.assignee[0].toUpperCase() : '?'}
                    </div>
                    <span className="label">担当者 👤</span>
                    <span className={`name ${latest.assignee === currentUser ? 'mention mention-me' : ''}`}>{latest.assignee || '未割り当て'}</span>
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
                <div className={`owner-item ${latest.current_owner === initialRequester ? 'has-ball' : ''} ${isTaskReq ? 'is-waiting' : ''} ${initialRequester === currentUser ? 'is-me' : ''}`}>
                    <span className="label">依頼者</span>
                    <span className={`name ${initialRequester === currentUser ? 'mention mention-me' : ''}`}>{initialRequester}</span>
                    <div className="ball-slot">{latest.current_owner === initialRequester && !isTransition ? ballIcon : ''}</div>
                </div>

                <div className="owner-connector">
                    <div className="arrow-icon">
                        {isTaskReq && '➔'}
                        {isReviewReq && '←'}
                    </div>
                    <div className="ball-slot">{isTransition ? ballIcon : ''}</div>
                </div>

                <div className={`owner-item ${latest.current_owner === latest.assignee ? 'has-ball' : ''} ${isReviewReq ? 'is-waiting' : ''} ${latest.assignee === currentUser ? 'is-me' : ''}`}>
                    <span className="label">担当者 👤</span>
                    <span className={`name ${latest.assignee === currentUser ? 'mention mention-me' : ''}`}>{latest.assignee || '未割り当て'}</span>
                    <div className="ball-slot">{latest.current_owner === latest.assignee && !isTransition ? ballIcon : ''}</div>
                </div>
            </div>
        </div>
    );
};


import { DbRecord } from './constants';
import { StatusBadge } from './StatusBadge';
import { BallOwnership } from './BallOwnership';
import { TaskMenu } from './TaskMenu';

interface ListRowProps {
    row: { latest: DbRecord, history: DbRecord[], initialRequester: string };
    currentUser: string;
    setSelectedTid: (tid: string) => void;
    activeMenuId: string | null;
    setActiveMenuId: (id: string | null) => void;
    handleTaskMove: (tid: string, status: string) => void;
}

export const ListRow = ({
    row,
    currentUser,
    setSelectedTid,
    activeMenuId,
    setActiveMenuId,
    handleTaskMove
}: ListRowProps) => {
    const latest = row.latest;
    const tid = latest.thread_id || 'unknown';

    return (
        <div className={`list-row ${activeMenuId === tid ? 'menu-active' : ''}`} onClick={() => setSelectedTid(tid)}>
            <div className="col-status">
                <StatusBadge status={latest.status} isSmall={true} />
            </div>
            <div className="col-goal">
                <span className="list-goal-text">{latest.main_goal || '名称未設定プロジェクト'}</span>
            </div>
            <div className="col-description">
                <p className="list-desc-text">{latest.description}</p>
            </div>
            <div className="col-ownership">
                <BallOwnership
                    variant="list"
                    latest={latest}
                    initialRequester={row.initialRequester}
                    currentUser={currentUser}
                />
            </div>
            <div className="col-deadline">
                <span className="list-deadline-text">{latest.deadline || '-'}</span>
            </div>
            <div className="col-actions" onClick={(e) => e.stopPropagation()}>
                <TaskMenu
                    tid={tid}
                    latest={latest}
                    currentUser={currentUser}
                    activeMenuId={activeMenuId}
                    setActiveMenuId={setActiveMenuId}
                    handleTaskMove={handleTaskMove}
                    setSelectedTid={setSelectedTid}
                    iconSize={16}
                    isRightAlign={true}
                />
            </div>
        </div>
    );
};

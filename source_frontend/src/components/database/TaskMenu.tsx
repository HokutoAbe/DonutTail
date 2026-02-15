
import { MoreHorizontal, Eye } from 'lucide-react';
import { DbRecord } from './constants';

interface TaskMenuProps {
    tid: string;
    latest: DbRecord;
    currentUser: string;
    activeMenuId: string | null;
    setActiveMenuId: (id: string | null) => void;
    handleTaskMove: (tid: string, status: string) => void;
    setSelectedTid: (tid: string) => void;
    initialRequester: string;
    iconSize?: number;
    isRightAlign?: boolean;
}

import { getStatusActions } from './actions';

export const TaskMenu = ({
    tid,
    latest,
    currentUser,
    activeMenuId,
    setActiveMenuId,
    handleTaskMove,
    setSelectedTid,
    initialRequester,
    iconSize = 18,
    isRightAlign = false
}: TaskMenuProps) => {

    const actions = getStatusActions(latest, currentUser, initialRequester);

    return (
        <div className="card-menu-wrapper" onClick={(e) => e.stopPropagation()}>
            <button
                className={`icon-btn menu-trigger ${activeMenuId === tid ? 'active' : ''}`}
                onClick={(e) => {
                    e.stopPropagation();
                    setActiveMenuId(activeMenuId === tid ? null : tid);
                }}
                title="その他のアクション"
            >
                <MoreHorizontal size={iconSize} />
            </button>
            {activeMenuId === tid && (
                <div className={`card-menu-dropdown ${isRightAlign ? 'right-align' : ''}`} onClick={(e) => e.stopPropagation()}>
                    <button className="menu-item" onClick={() => { setSelectedTid(tid); setActiveMenuId(null); }}>
                        <Eye size={16} />
                        <span>詳細を表示</span>
                    </button>
                    {actions.length > 0 && <div className="menu-divider"></div>}
                    {actions.map(action => (
                        <button
                            key={action.label}
                            className="menu-item action-item"
                            onClick={() => {
                                handleTaskMove(tid, action.targetStatus);
                                setActiveMenuId(null);
                            }}
                        >
                            {action.icon}
                            <span>{action.label}</span>
                        </button>
                    ))}
                </div>
            )}
        </div>
    );
};

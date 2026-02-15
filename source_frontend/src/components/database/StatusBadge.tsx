
import { getStatusColor, getStatusLabel } from './constants';

interface StatusBadgeProps {
    status: string;
    isLarge?: boolean;
    isSmall?: boolean;
}

export const StatusBadge = ({ status, isLarge = false, isSmall = false }: StatusBadgeProps) => {
    const className = isLarge ? 'status-badge large' : (isSmall ? 'status-badge-small' : 'status-badge');
    return (
        <span className={`${className} ${getStatusColor(status)}`}>
            <span className="status-dot-indicator"></span>
            {getStatusLabel(status)}
        </span>
    );
};

import React from 'react';
import { Play, Send, CheckCircle, RotateCcw } from 'lucide-react';
import { DbRecord, calculateCurrentOwner } from './constants';

export const getStatusActions = (latest: DbRecord, currentUser: string, initialRequester: string) => {
    // Determine who SHOULD have the ball in the current status
    const authorizedOwner = calculateCurrentOwner(latest.status, initialRequester, latest.assignee);

    // Only allow actions if current user is the authorized owner
    if (authorizedOwner.toLowerCase() !== currentUser.toLowerCase()) return [];

    const s = latest.status.toUpperCase();
    const actions: { label: string, targetStatus: string, icon: React.ReactNode }[] = [];

    // Define role-based permitted transitions
    if (s === 'TASK_REQUESTED') {
        actions.push({ label: '作業を開始する', targetStatus: 'IN_PROGRESS', icon: <Play size={16} /> });
    } else if (s === 'IN_PROGRESS') {
        actions.push({ label: 'レビューを依頼する', targetStatus: 'REVIEW_REQUESTED', icon: <Send size={16} /> });
    } else if (s === 'REVIEW_REQUESTED') {
        actions.push({ label: '確認を開始する', targetStatus: 'UNDER_REVIEW', icon: <Play size={16} /> });
        actions.push({ label: '承認・完了とする', targetStatus: 'DONE', icon: <CheckCircle size={16} /> });
        actions.push({ label: '修正を依頼する', targetStatus: 'IN_PROGRESS', icon: <RotateCcw size={16} /> });
    } else if (s === 'UNDER_REVIEW') {
        actions.push({ label: '承認・完了とする', targetStatus: 'DONE', icon: <CheckCircle size={16} /> });
        actions.push({ label: '修正を依頼する', targetStatus: 'IN_PROGRESS', icon: <RotateCcw size={16} /> });
    } else if (s === 'DONE') {
        actions.push({ label: '再開する', targetStatus: 'TASK_REQUESTED', icon: <Play size={16} /> });
    }
    return actions;
};

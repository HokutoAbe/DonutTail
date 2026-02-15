import React from 'react';
import { X, Play, Send, Pause, CheckCircle, RotateCcw } from 'lucide-react';
import { DbRecord } from './constants';

export const getStatusActions = (latest: DbRecord, currentUser: string) => {
    // Only allow actions if current user has the ball (is current_owner)
    if (latest.current_owner !== currentUser) return [];

    const s = latest.status.toUpperCase();
    const actions: { label: string, targetStatus: string, icon: React.ReactNode }[] = [];

    // Define role-based permitted transitions
    if (s === 'TASK_REQUESTED' || s === 'TODO') {
        actions.push({ label: '作業を開始する', targetStatus: 'IN_PROGRESS', icon: <Play size={16} /> });
        if (s === 'TASK_REQUESTED') {
            actions.push({ label: 'お断りする', targetStatus: 'PENDING', icon: <X size={16} /> });
        }
    } else if (s === 'IN_PROGRESS' || s === 'WIP') {
        actions.push({ label: 'レビューを依頼する', targetStatus: 'REVIEW_REQUESTED', icon: <Send size={16} /> });
        actions.push({ label: '一時中断する', targetStatus: 'PENDING', icon: <Pause size={16} /> });
    } else if (s === 'REVIEW_REQUESTED') {
        actions.push({ label: '確認を開始する', targetStatus: 'UNDER_REVIEW', icon: <Play size={16} /> });
        actions.push({ label: '承認・完了とする', targetStatus: 'DONE', icon: <CheckCircle size={16} /> });
        actions.push({ label: '修正を依頼する', targetStatus: 'IN_PROGRESS', icon: <RotateCcw size={16} /> });
    } else if (s === 'UNDER_REVIEW') {
        actions.push({ label: '承認・完了とする', targetStatus: 'DONE', icon: <CheckCircle size={16} /> });
        actions.push({ label: '修正を依頼する', targetStatus: 'IN_PROGRESS', icon: <RotateCcw size={16} /> });
    } else if (s === 'DONE' || s === 'PENDING') {
        actions.push({ label: '再開する', targetStatus: 'TODO', icon: <Play size={16} /> });
    }
    return actions;
};

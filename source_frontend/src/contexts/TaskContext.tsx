import React, { createContext, useContext, useState, useCallback } from 'react';
import Papa from 'papaparse';
import { DbRecord } from '../components/database/constants';
import { fetchUserTasks } from '../lib/gemini';

interface TaskContextType {
    tasks: DbRecord[];
    isRefreshing: boolean;
    error: string | null;
    refreshTasks: (workspaceId?: string, isGlobal?: boolean, currentUser?: string, participatingWorkspaces?: string[]) => Promise<void>;
}

const TaskContext = createContext<TaskContextType | undefined>(undefined);

export const TaskProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    const [tasks, setTasks] = useState<DbRecord[]>([]);
    const [isRefreshing, setIsRefreshing] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const refreshTasks = useCallback(async (workspaceId?: string, isGlobal?: boolean, currentUser?: string, participatingWorkspaces?: string[]) => {
        const CLOUD_RUN_URL = import.meta.env.VITE_CLOUD_RUN_URL;
        if (!CLOUD_RUN_URL) {
            setError('Cloud RunのURLが設定されていません。.env ファイルに VITE_CLOUD_RUN_URL を設定してください。');
            return;
        }

        setIsRefreshing(true);
        setError(null);

        try {
            if (isGlobal && currentUser) {
                let globalTasks = await fetchUserTasks(currentUser);
                if (participatingWorkspaces) {
                    globalTasks = globalTasks.filter((t: DbRecord) => participatingWorkspaces.includes(t.workspace_id));
                }
                setTasks(globalTasks);
                return;
            }

            if (!workspaceId) {
                // If no workspaceId and not global, clear tasks or do nothing
                setTasks([]);
                return;
            }

            const response = await fetch(`${CLOUD_RUN_URL}?workspace_id=${encodeURIComponent(workspaceId)}`, {
                method: 'GET',
                headers: {
                    'Accept': 'text/csv, application/json'
                }
            });

            if (!response.ok) {
                let errorMsg = `Server Error: ${response.status} ${response.statusText}`;
                try {
                    const errorData = await response.json();
                    if (errorData.error) errorMsg = `Server Error: ${errorData.error}`;
                } catch {
                    // Not JSON
                }
                throw new Error(errorMsg);
            }

            const csvContent = await response.text();
            if (!csvContent || csvContent.trim() === "") {
                setTasks([]);
                return;
            }

            Papa.parse(csvContent, {
                header: true,
                skipEmptyLines: true,
                dynamicTyping: false,
                complete: (results) => {
                    if (results.data) {
                        setTasks(results.data as DbRecord[]);
                    }
                },
                error: (err: Error) => {
                    setError(`Parsing Error: ${err.message}`);
                }
            });
        } catch (err) {
            console.error('TaskContext fetch error:', err);
            setError(err instanceof Error ? err.message : 'データの取得に失敗しました');
        } finally {
            setIsRefreshing(false);
        }
    }, []);

    return (
        <TaskContext.Provider value={{ tasks, isRefreshing, error, refreshTasks }}>
            {children}
        </TaskContext.Provider>
    );
};

export const useTasks = () => {
    const context = useContext(TaskContext);
    if (context === undefined) {
        throw new Error('useTasks must be used within a TaskProvider');
    }
    return context;
};

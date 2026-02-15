import { useState, useEffect } from 'react'
import { MessageSquare, ChevronDown, LogOut, Settings, ArrowLeft, SquareKanbanDashed, UsersRound } from 'lucide-react'
import { ChatView } from './components/ChatView'
import { DatabaseView } from './components/DatabaseView'
import { fetchWorkspaceInfo, updateWorkspaceMembers, registerUser, loginUser, fetchUserWorkspaces, fetchGlobalUsers } from './lib/gemini'
import { DonutTailIcon } from './components/DonutTailIcon'
import { LandingPage } from './components/LandingPage'
import './index.css'
import './App.css'

type User = { id: string; name: string }

type ViewMode = 'chat' | 'database' | 'global_database' | 'settings'
type MainView = 'landing' | 'register' | 'login' | 'app'


function App() {
    const getPathInfo = () => {
        const segments = window.location.pathname.split('/').filter(Boolean).map(s => {
            try {
                return decodeURIComponent(s);
            } catch {
                return s;
            }
        });
        const first = segments[0]; // dashboard, signin, signup
        const second = segments[1]; // board, settings, workspace
        const third = segments[2]; // workspaceId (if second is workspace)
        const fourth = segments[3]; // board, settings (if second is workspace)

        if (first === 'signin') return { main: 'login' as const, top: 'global' as const, ws: null, mode: 'chat' as const };
        if (first === 'signup') return { main: 'register' as const, top: 'global' as const, ws: null, mode: 'chat' as const };

        if (first === 'dashboard') {
            if (!second || (second === 'workspace' && !third)) {
                // /dashboard or /dashboard/workspace -> Workspace Selection (Welcome)
                return { main: 'app' as const, top: 'workspace' as const, ws: null, mode: 'chat' as const };
            }
            if (second === 'board') {
                return { main: 'app' as const, top: 'global' as const, ws: null, mode: 'global_database' as const };
            }
            if (second === 'settings') {
                return { main: 'app' as const, top: 'settings' as const, ws: null, mode: 'chat' as const };
            }
            if (second === 'workspace' && third) {
                if (fourth === 'chat') {
                    return { main: 'app' as const, top: 'workspace' as const, ws: third, mode: 'chat' as const };
                }
                if (fourth === 'board') {
                    return { main: 'app' as const, top: 'workspace' as const, ws: third, mode: 'database' as const };
                }
                if (fourth === 'settings') {
                    return { main: 'app' as const, top: 'workspace' as const, ws: third, mode: 'settings' as const };
                }
                // Default fallback for /dashboard/workspace/:wsId
                return { main: 'app' as const, top: 'workspace' as const, ws: third, mode: 'chat' as const };
            }
            // Fallback
            return { main: 'app' as const, top: 'workspace' as const, ws: null, mode: 'chat' as const };
        }

        return { main: 'landing' as const, top: 'global' as const, ws: null, mode: 'chat' as const };
    };

    const [viewMode, setViewMode] = useState<ViewMode>(() => getPathInfo().mode);
    const [topLevelView, setTopLevelView] = useState<'global' | 'workspace' | 'settings'>(() => getPathInfo().top);
    const [mainView, setMainView] = useState<MainView>(() => getPathInfo().main);
    const [workspaceId, setWorkspaceId] = useState<string | null>(() => getPathInfo().ws);
    const [workspaceUsers, setWorkspaceUsers] = useState<string[]>([]);
    const [myWorkspaces, setMyWorkspaces] = useState<string[]>([]);
    const [allGlobalUsers, setAllGlobalUsers] = useState<User[]>([]);
    const [currentUser, setCurrentUser] = useState<string>(() => {
        return localStorage.getItem('active_user') || ''
    });
    const [dbFilter, setDbFilter] = useState<'all' | 'my-ball' | 'involved'>('all');
    const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);
    const [isDbMenuOpen, setIsDbMenuOpen] = useState(true);
    const [isWsMenuOpen, setIsWsMenuOpen] = useState(false);
    const [wsInput, setWsInput] = useState('');
    const [regInput, setRegInput] = useState({ id: '', name: '', password: '', confirmPassword: '' });
    const [loginId, setLoginId] = useState('');
    const [loginPassword, setLoginPassword] = useState('');
    const [isRegistering, setIsRegistering] = useState(false);
    const [hideFailureMessages, setHideFailureMessages] = useState(() => {
        const saved = localStorage.getItem('chat_hide_failures_global')
        return saved === null ? true : saved === 'true'
    });

    const handleCreateWorkspace = async (id: string) => {
        if (!id.trim()) return;
        const formattedId = id.trim().toLowerCase().replace(/\s+/g, '-');

        // Ensure the creator is added as a member immediately
        if (currentUser) {
            try {
                // Try to get info first, if not found, it's a new one
                const info = await fetchWorkspaceInfo(formattedId);
                const currentMembers = info?.members || [];
                if (!currentMembers.includes(currentUser)) {
                    await updateWorkspaceMembers(formattedId, [...currentMembers, currentUser]);
                }
            } catch (err) {
                // If it fails (e.g. 404), create it with current user
                await updateWorkspaceMembers(formattedId, [currentUser]);
            }
        }

        setWorkspaceId(formattedId);
        localStorage.setItem('active_workspace', formattedId);
        window.history.pushState({}, '', `/dashboard/workspace/${formattedId}/chat`);
    };

    const handleHandleRegistration = async () => {
        if (!regInput.id.trim() || !regInput.password) {
            alert("User ID and Password are required");
            return;
        }
        if (regInput.password !== regInput.confirmPassword) {
            alert("Passwords do not match");
            return;
        }
        setIsRegistering(true);
        try {
            await registerUser(regInput.id, regInput.name, regInput.password);
            setCurrentUser(regInput.id);
            localStorage.setItem('active_user', regInput.id);
            setMainView('app');
            window.history.pushState({}, '', '/dashboard');
            alert("User registered successfully!");
        } catch (err: any) {
            console.error(err);
            alert(err.message || "Registration failed");
        } finally {
            setIsRegistering(false);
        }
    };

    const handleLogin = async () => {
        if (!loginId.trim() || !loginPassword) {
            alert("User ID and Password are required");
            return;
        }
        try {
            const data = await loginUser(loginId.trim(), loginPassword);
            if (data.success) {
                setCurrentUser(loginId.trim());
                localStorage.setItem('active_user', loginId.trim());
                setMainView('app');
                window.history.pushState({}, '', '/dashboard');
            }
        } catch (err: any) {
            console.error(err);
            alert(err.message || "Login failed");
        }
    };

    // Load workspace data from backend
    useEffect(() => {
        if (!workspaceId) {
            setWorkspaceUsers([]);
            return;
        }

        setWorkspaceUsers([]); // Clear previous users immediately to avoid flicker
        const loadWs = async () => {
            try {
                const info = await fetchWorkspaceInfo(workspaceId);
                if (info && info.members) {
                    setWorkspaceUsers(info.members);
                }
            } catch (err) {
                console.error("Failed to load workspace:", err);
            }
        };

        loadWs();
    }, [workspaceId]);

    // Load available workspaces for user
    useEffect(() => {
        if (!currentUser) return;
        const loadMyWorkspaces = async () => {
            try {
                const list = await fetchUserWorkspaces(currentUser);
                setMyWorkspaces(list);
            } catch (err) {
                console.error("Failed to load my workspaces:", err);
            }
        };
        loadMyWorkspaces();
    }, [currentUser, workspaceId]);

    // Load ALL global users for the switcher
    useEffect(() => {
        const loadAllUsers = async () => {
            try {
                const users = await fetchGlobalUsers();
                setAllGlobalUsers(users);
            } catch (err) {
                console.error("Failed to load global users:", err);
            }
        };
        loadAllUsers();
    }, [isUserMenuOpen]); // Refresh when menu opens

    // Handle browser back/forward buttons
    useEffect(() => {
        const handlePopState = () => {
            const info = getPathInfo();
            setMainView(info.main);
            setTopLevelView(info.top);
            setWorkspaceId(info.ws);
            setViewMode(info.mode);
        };
        window.addEventListener('popstate', handlePopState);
        return () => window.removeEventListener('popstate', handlePopState);
    }, []);

    const handleUpdateUsers = async (usersStr: string) => {
        const usersList = usersStr.split(',').map(u => u.trim()).filter(u => u.length > 0);
        if (usersList.length === 0 || !workspaceId) return;

        setWorkspaceUsers(usersList);
        try {
            await updateWorkspaceMembers(workspaceId, usersList);
        } catch (err) {
            console.error("Failed to save members:", err);
        }

        if (!usersList.includes(currentUser) && usersList.length > 0) {
            setCurrentUser(usersList[0]);
        }
    };

    // Generate user name map for display purposes
    const userMap = allGlobalUsers.reduce((acc, user) => {
        acc[user.id] = user.name || user.id;
        return acc;
    }, {} as Record<string, string>);

    if (mainView === 'landing') {
        return (
            <LandingPage
                currentUser={currentUser}
                setCurrentUser={setCurrentUser}
                setMainView={setMainView}
                isUserMenuOpen={isUserMenuOpen}
                setIsUserMenuOpen={setIsUserMenuOpen}
            />
        );
    }

    if (mainView === 'login') {
        return (
            <div className="workspace-setup">
                <button className="back-floating-btn" onClick={() => { setMainView('landing'); window.history.pushState({}, '', '/'); }}>
                    <ArrowLeft size={18} />
                    <span>戻る</span>
                </button>
                <div className="setup-card">
                    <DonutTailIcon size={64} className="setup-icon" />
                    <h1>サインイン</h1>
                    <p>ユーザーIDを入力して続行してください。</p>
                    <div className="setup-input-group">
                        <input
                            type="text"
                            placeholder="ユーザーID"
                            value={loginId}
                            onChange={(e) => setLoginId(e.target.value)}
                            onKeyDown={(e) => e.key === 'Enter' && handleLogin()}
                        />
                        <input
                            type="password"
                            placeholder="パスワード"
                            value={loginPassword}
                            onChange={(e) => setLoginPassword(e.target.value)}
                            onKeyDown={(e) => e.key === 'Enter' && handleLogin()}
                        />
                        <button onClick={handleLogin}>
                            サインイン
                        </button>
                        <button className="secondary-btn" onClick={() => { setMainView('register'); window.history.pushState({}, '', '/signup'); }}>
                            新規アカウント作成
                        </button>
                    </div>
                </div>
            </div>
        );
    }

    if (mainView === 'register') {
        return (
            <div className="workspace-setup">
                <button className="back-floating-btn" onClick={() => { setMainView('landing'); window.history.pushState({}, '', '/'); }}>
                    <ArrowLeft size={18} />
                    <span>戻る</span>
                </button>
                <div className="setup-card">
                    <DonutTailIcon size={64} className="setup-icon" />
                    <h1>ユーザー登録</h1>
                    <p>新しいユーザーを登録します。</p>
                    <div className="setup-input-group">
                        <input
                            type="text"
                            placeholder="ユーザーID"
                            value={regInput.id}
                            onChange={(e) => setRegInput({ ...regInput, id: e.target.value })}
                        />
                        <input
                            type="text"
                            placeholder="氏名（任意）"
                            value={regInput.name}
                            onChange={(e) => setRegInput({ ...regInput, name: e.target.value })}
                        />
                        <input
                            type="password"
                            placeholder="パスワード"
                            value={regInput.password}
                            onChange={(e) => setRegInput({ ...regInput, password: e.target.value })}
                        />
                        <input
                            type="password"
                            placeholder="パスワード（確認用）"
                            value={regInput.confirmPassword}
                            onChange={(e) => setRegInput({ ...regInput, confirmPassword: e.target.value })}
                        />
                        <button onClick={handleHandleRegistration} disabled={isRegistering}>
                            {isRegistering ? '登録中...' : 'ユーザーを登録'}
                        </button>
                        <button className="secondary-btn" onClick={() => { setMainView('login'); window.history.pushState({}, '', '/signin'); }}>
                            既存のIDでサインイン
                        </button>
                    </div>
                </div>
            </div>
        );
    }

    return (
        <div className="app-layout">
            <header className="global-header">
                <div className="header-left">
                    <div className="logo-compact" onClick={() => { setMainView('landing'); window.history.pushState({}, '', '/'); }}>
                        <DonutTailIcon size={20} />
                        <span>Donut Tail</span>
                    </div>
                </div>
                <div className="header-right">
                    <div className="user-profile-trigger" onClick={() => setIsUserMenuOpen(!isUserMenuOpen)}>
                        <div className="avatar-small">
                            {currentUser[0]?.toUpperCase() || '?'}
                        </div>
                        <span className="user-name">{currentUser || 'Guest'}</span>
                        <ChevronDown size={14} className={isUserMenuOpen ? 'rotate' : ''} />

                        {isUserMenuOpen && (
                            <div className="user-dropdown">
                                <div className="dropdown-header"></div>

                                <div className="dropdown-divider"></div>
                                <div className="dropdown-item logout-item" onClick={() => {
                                    localStorage.removeItem('active_user');
                                    localStorage.removeItem('active_workspace');
                                    setCurrentUser('');
                                    setWorkspaceId(null);
                                    setMainView('login');
                                    setIsUserMenuOpen(false);
                                    window.history.pushState({}, '', '/');
                                }}>
                                    <LogOut size={16} />
                                    <span>ログアウト</span>
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            </header>

            <div className="app-main-container">
                <aside className="sidebar-global">
                    <button
                        className={`global-nav-item ${topLevelView === 'workspace' ? 'active' : ''}`}
                        onClick={() => {
                            setMainView('app');
                            setTopLevelView('workspace');
                            window.history.pushState({}, '', workspaceId ? `/dashboard/workspace/${workspaceId}/chat` : '/dashboard');
                        }}
                        title="ワークスペース"
                    >
                        <UsersRound size={24} />
                    </button>

                    <button
                        className={`global-nav-item ${topLevelView === 'global' ? 'active' : ''}`}
                        onClick={() => {
                            setMainView('app');
                            setTopLevelView('global');
                            setViewMode('global_database');
                            window.history.pushState({}, '', '/dashboard/board');
                        }}
                        title="全体ボード"
                    >
                        <SquareKanbanDashed size={24} />
                    </button>

                    <button
                        className={`global-nav-item ${topLevelView === 'settings' ? 'active' : ''}`}
                        onClick={() => {
                            setMainView('app');
                            setTopLevelView('settings');
                            setViewMode('chat');
                            window.history.pushState({}, '', '/dashboard/settings');
                        }}
                        title="全体設定"
                    >
                        <Settings size={24} />
                    </button>

                    <div style={{ marginTop: 'auto' }}>
                        <div className="status-indicator" title="AIエンジン稼働中">
                            <div className="pulse-dot"></div>
                        </div>
                    </div>
                </aside>

                {(topLevelView === 'global' || topLevelView === 'workspace') && (
                    <aside className="sidebar-workspace">
                        <nav className="sidebar-nav">
                            {topLevelView === 'workspace' && (
                                <div className="workspace-badge-container">
                                    <div className="workspace-badge" onClick={() => setIsWsMenuOpen(!isWsMenuOpen)}>
                                        <span className="ws-id">{workspaceId ? `#${workspaceId}` : 'ワークスペースを選択'}</span>
                                        <ChevronDown size={14} className={isWsMenuOpen ? 'rotate' : ''} style={{ marginLeft: '4px', opacity: 0.6 }} />

                                        {isWsMenuOpen && (
                                            <div className="ws-dropdown" onClick={e => e.stopPropagation()}>
                                                <div className="dropdown-header">参加中のワークスペース</div>
                                                <div className="ws-list-compact">
                                                    {myWorkspaces.length > 0 ? (
                                                        myWorkspaces.map(ws => (
                                                            <div
                                                                key={ws}
                                                                className={`ws-item-compact ${workspaceId === ws ? 'active' : ''}`}
                                                                onClick={() => {
                                                                    setMainView('app');
                                                                    setWorkspaceId(ws);
                                                                    setTopLevelView('workspace');
                                                                    setViewMode('chat');
                                                                    window.history.pushState({}, '', `/dashboard/workspace/${ws}/chat`);
                                                                    setIsWsMenuOpen(false);
                                                                }}
                                                            >
                                                                <span className="ws-hash">#</span>
                                                                <span className="ws-name">{ws}</span>
                                                                {workspaceId === ws && <div className="active-dot" />}
                                                            </div>
                                                        ))
                                                    ) : (
                                                        <div className="dropdown-empty-mini">ワークスペースがありません</div>
                                                    )}
                                                </div>

                                                <div className="ws-create-mini">
                                                    <input
                                                        type="text"
                                                        placeholder="新しく作成..."
                                                        value={wsInput}
                                                        onChange={(e) => setWsInput(e.target.value)}
                                                        onKeyDown={(e) => e.key === 'Enter' && handleCreateWorkspace(wsInput)}
                                                    />
                                                    <button onClick={() => { handleCreateWorkspace(wsInput); setWsInput(''); }}>+</button>
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                    <div className="sidebar-divider"></div>
                                </div>
                            )}

                            {topLevelView === 'global' ? (
                                <div className="nav-group">
                                    <div className={`nav-item-container ${viewMode === 'global_database' ? 'active' : ''}`}>
                                        <button
                                            className="nav-item-main"
                                            onClick={() => setViewMode('global_database')}
                                        >
                                            <SquareKanbanDashed size={20} />
                                            <span>全体ボード</span>
                                        </button>
                                        <button
                                            className="nav-item-toggle"
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                setIsDbMenuOpen(!isDbMenuOpen);
                                            }}
                                            title={isDbMenuOpen ? "メニューを閉じる" : "メニューを開く"}
                                        >
                                            <ChevronDown size={16} className={`menu-arrow ${isDbMenuOpen ? 'rotate' : ''}`} />
                                        </button>
                                    </div>

                                    {isDbMenuOpen && (
                                        <div className="sub-nav">
                                            <button
                                                className={`sub-nav-item ${(dbFilter === 'all' && viewMode === 'global_database') ? 'active' : ''}`}
                                                onClick={() => { setDbFilter('all'); setViewMode('global_database'); }}
                                            >
                                                <div className="dot"></div>
                                                <span>全部のタスク</span>
                                            </button>
                                            <button
                                                className={`sub-nav-item ${(dbFilter === 'my-ball' && viewMode === 'global_database') ? 'active' : ''}`}
                                                onClick={() => { setDbFilter('my-ball'); setViewMode('global_database'); }}
                                            >
                                                <div className="dot"></div>
                                                <span>自分にボールがある</span>
                                            </button>
                                            <button
                                                className={`sub-nav-item ${(dbFilter === 'involved' && viewMode === 'global_database') ? 'active' : ''}`}
                                                onClick={() => { setDbFilter('involved'); setViewMode('global_database'); }}
                                            >
                                                <div className="dot"></div>
                                                <span>自分が関連している</span>
                                            </button>
                                        </div>
                                    )}
                                </div>
                            ) : (
                                workspaceId && (
                                    <>
                                        <button
                                            className={`nav-item ${viewMode === 'chat' ? 'active' : ''}`}
                                            onClick={() => { setViewMode('chat'); window.history.pushState({}, '', `/dashboard/workspace/${workspaceId}/chat`); }}
                                        >
                                            <MessageSquare size={20} />
                                            <span>チャット</span>
                                        </button>

                                        <div className="nav-group">
                                            <div className={`nav-item-container ${viewMode === 'database' ? 'active' : ''}`}>
                                                <button
                                                    className="nav-item-main"
                                                    onClick={() => { setViewMode('database'); window.history.pushState({}, '', `/dashboard/workspace/${workspaceId}/board`); }}
                                                >
                                                    <SquareKanbanDashed size={20} />
                                                    <span>ボード</span>
                                                </button>
                                                <button
                                                    className="nav-item-toggle"
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        setIsDbMenuOpen(!isDbMenuOpen);
                                                    }}
                                                    title={isDbMenuOpen ? "メニューを閉じる" : "メニューを開く"}
                                                >
                                                    <ChevronDown size={16} className={`menu-arrow ${isDbMenuOpen ? 'rotate' : ''}`} />
                                                </button>
                                            </div>

                                            {isDbMenuOpen && (
                                                <div className="sub-nav">
                                                    <button
                                                        className={`sub-nav-item ${(dbFilter === 'all' && viewMode === 'database') ? 'active' : ''}`}
                                                        onClick={() => { setDbFilter('all'); setViewMode('database'); }}
                                                    >
                                                        <div className="dot"></div>
                                                        <span>全部のタスク</span>
                                                    </button>
                                                    <button
                                                        className={`sub-nav-item ${(dbFilter === 'my-ball' && viewMode === 'database') ? 'active' : ''}`}
                                                        onClick={() => { setDbFilter('my-ball'); setViewMode('database'); }}
                                                    >
                                                        <div className="dot"></div>
                                                        <span>自分にボールがある</span>
                                                    </button>
                                                    <button
                                                        className={`sub-nav-item ${(dbFilter === 'involved' && viewMode === 'database') ? 'active' : ''}`}
                                                        onClick={() => { setDbFilter('involved'); setViewMode('database'); }}
                                                    >
                                                        <div className="dot"></div>
                                                        <span>自分が関連している</span>
                                                    </button>
                                                </div>
                                            )}
                                        </div>

                                        <button
                                            className={`nav-item ${viewMode === 'settings' ? 'active' : ''}`}
                                            onClick={() => { setViewMode('settings'); window.history.pushState({}, '', `/dashboard/workspace/${workspaceId}/settings`); }}
                                        >
                                            <Settings size={20} />
                                            <span>設定</span>
                                        </button>
                                    </>
                                )
                            )}
                        </nav>
                        <div className="sidebar-footer">
                            <div className="workspace-label-mini">{topLevelView === 'global' ? '全体' : (workspaceId ? `#${workspaceId}` : 'ワークスペースなし')}</div>
                        </div>
                    </aside>
                )}

                <main className="main-viewport">
                    <div className="content-container">
                        {topLevelView === 'settings' ? (
                            <div className="settings-viewport">
                                <div className="settings-container">
                                    <h1>全体設定</h1>
                                    <p className="settings-subtitle">アプリ全体の基本設定を管理します</p>

                                    <div className="settings-section">
                                        <div className="section-title">共通設定</div>
                                        <div className="settings-option">
                                            <label className="checkbox-label">
                                                <input
                                                    type="checkbox"
                                                    checked={hideFailureMessages}
                                                    onChange={(e) => {
                                                        const newVal = e.target.checked;
                                                        setHideFailureMessages(newVal);
                                                        localStorage.setItem('chat_hide_failures_global', String(newVal));
                                                    }}
                                                />
                                                <span>解析失敗時のチャットメッセージを表示しない</span>
                                            </label>
                                            <p className="option-desc">AIがチャットの内容を解析できなかった際のエラー通知を非表示にします。</p>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        ) : viewMode === 'global_database' ? (
                            <div style={{ height: '100%' }}>
                                <DatabaseView
                                    key="global"
                                    currentUser={currentUser}
                                    sidebarFilter={dbFilter}
                                    isGlobal={true}
                                    workspaceUsers={allGlobalUsers.map(u => u.id)}
                                    userMap={userMap}
                                    participatingWorkspaces={myWorkspaces}
                                />
                            </div>
                        ) : !workspaceId ? (
                            <div className="welcome-viewport">
                                {/* ... welcome content ... */}
                                <div className="setup-card compact">
                                    <DonutTailIcon size={64} className="setup-icon" />
                                    <h2>おかえりなさい、 @{currentUser}</h2>
                                    <p>ワークスペースを選択してはじめるか、全体ボードを確認しましょう。</p>

                                    <div className="welcome-ws-section">
                                        <div className="section-header">参加中のワークスペース</div>
                                        <div className="welcome-ws-grid">
                                            {myWorkspaces.length > 0 ? (
                                                myWorkspaces.map(ws => (
                                                    <div
                                                        key={ws}
                                                        className="welcome-ws-card"
                                                        onClick={() => {
                                                            setMainView('app');
                                                            setWorkspaceId(ws);
                                                            setTopLevelView('workspace');
                                                            setViewMode('chat');
                                                            window.history.pushState({}, '', `/dashboard/workspace/${ws}/chat`);
                                                        }}
                                                    >
                                                        <div className="ws-avatar">#</div>
                                                        <div className="ws-info">
                                                            <span className="ws-name">{ws}</span>
                                                            <span className="ws-desc">ワークスペース</span>
                                                        </div>
                                                    </div>
                                                ))
                                            ) : (
                                                <div className="empty-state-mini">
                                                    参加中のワークスペースがありません。ヘッダーから作成しましょう！
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            </div>
                        ) : (
                            <>
                                <div style={{ display: viewMode === 'chat' ? 'block' : 'none', height: '100%' }}>
                                    <ChatView
                                        key={workspaceId}
                                        currentUser={currentUser}
                                        workspaceId={workspaceId}
                                        workspaceUsers={workspaceUsers}
                                        viewMode={viewMode}
                                        hideFailureMessages={hideFailureMessages}
                                    />
                                </div>
                                <div style={{ display: viewMode === 'database' ? 'block' : 'none', height: '100%' }}>
                                    <DatabaseView
                                        key={workspaceId}
                                        currentUser={currentUser}
                                        sidebarFilter={dbFilter}
                                        workspaceId={workspaceId}
                                        workspaceUsers={workspaceUsers}
                                        userMap={userMap}
                                        participatingWorkspaces={myWorkspaces}
                                    />
                                </div>
                                <div style={{ display: viewMode === 'settings' ? 'block' : 'none', height: '100%' }}>
                                    <div className="settings-viewport">
                                        <div className="settings-container">
                                            <h1>ワークスペース設定</h1>
                                            <p className="settings-subtitle">#{workspaceId} のメンバーと基本設定を管理します</p>

                                            <div className="settings-section">
                                                <div className="section-title">メンバー</div>
                                                <div className="member-editor-base">
                                                    <p>このワークスペースにアクセスできるメンバーを管理します。複数のユーザーIDはコンマで区切ってください。</p>
                                                    <textarea
                                                        key={`members-${workspaceId}-${workspaceUsers.join(',')}`}
                                                        defaultValue={workspaceUsers.join(', ')}
                                                        placeholder="ユーザー名を入力してください"
                                                        onBlur={(e) => handleUpdateUsers(e.target.value)}
                                                    />
                                                </div>
                                            </div>

                                            <div className="settings-section danger-zone">
                                                <div className="section-title">危険な操作</div>
                                                <div className="danger-box">
                                                    <div className="danger-info">
                                                        <strong>ワークスペースを脱退</strong>
                                                        <span>このワークスペース内の全てのチャットとタスクにアクセスできなくなります。</span>
                                                    </div>
                                                    <button className="leave-ws-btn" onClick={() => {
                                                        localStorage.removeItem('active_workspace');
                                                        setWorkspaceId(null);
                                                        window.history.pushState({}, '', '/');
                                                        setViewMode('chat');
                                                    }}>
                                                        ワークスペースを脱退
                                                    </button>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </>
                        )}

                    </div>
                </main>
            </div>
        </div>
    )
}

export default App

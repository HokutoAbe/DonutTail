import { LogOut, ChevronDown, MessageSquare, SquareKanbanDashed, Bot, RefreshCw, Search, ArrowUp } from 'lucide-react'
import { DonutTailIcon } from './DonutTailIcon'

interface LandingPageProps {
    currentUser: string;
    setCurrentUser: (user: string) => void;
    setMainView: (view: 'landing' | 'register' | 'login' | 'app') => void;
    isUserMenuOpen: boolean;
    setIsUserMenuOpen: (isOpen: boolean) => void;
}

export const LandingPage = ({
    currentUser,
    setCurrentUser,
    setMainView,
    isUserMenuOpen,
    setIsUserMenuOpen
}: LandingPageProps) => {
    return (
        <div className="landing-viewport">
            <header className="landing-header">
                <div className="logo-compact">
                    <DonutTailIcon size={32} />
                    <span>Donut Tail</span>
                </div>
                <div className="landing-nav-btns">
                    {currentUser ? (
                        <div style={{ display: 'flex', alignItems: 'center', gap: '1.5rem' }}>
                            <button className="landing-btn" onClick={() => { setMainView('app'); window.history.pushState({}, '', '/dashboard'); }}>
                                ダッシュボードへ
                            </button>
                            <div className="user-profile-trigger" onClick={() => setIsUserMenuOpen(!isUserMenuOpen)}>
                                <div className="avatar-small">
                                    {currentUser[0]?.toUpperCase() || '?'}
                                </div>
                                <span className="user-name" style={{ color: 'white' }}>{currentUser}</span>
                                <ChevronDown size={14} className={isUserMenuOpen ? 'rotate' : ''} />

                                {isUserMenuOpen && (
                                    <div className="user-dropdown" style={{ top: 'calc(100% + 10px)', right: 0 }}>
                                        <div className="dropdown-header">ログイン中:</div>
                                        <div className="dropdown-item active">
                                            <div className="avatar-mini">{currentUser[0]?.toUpperCase()}</div>
                                            <div className="user-info-mini">
                                                <span className="user-info-name">{currentUser}</span>
                                                <span className="user-info-id">現在のセッション</span>
                                            </div>
                                        </div>
                                        <div className="dropdown-divider"></div>
                                        <div className="dropdown-item logout-item" onClick={() => {
                                            localStorage.removeItem('active_user');
                                            localStorage.removeItem('active_workspace');
                                            setCurrentUser('');
                                            setMainView('landing');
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
                    ) : (
                        <>
                            <button className="landing-btn outline" onClick={() => { setMainView('login'); window.history.pushState({}, '', '/signin'); }}>
                                サインイン
                            </button>
                            <button className="landing-btn primary" onClick={() => { setMainView('register'); window.history.pushState({}, '', '/signup'); }}>
                                はじめる
                            </button>
                        </>
                    )}
                </div>
            </header>

            <main className="landing-content">
                <div className="hero-section">
                    <h1>AIとの共同作業で<br /><span>「どうなっている?」を解決</span></h1>
                    <p>
                        Donut Tailは、AIアシストによりタスクの「どうなっている?」を解決するツールです。<br />
                        「ボール」の概念でタスクの所在を可視化し、ステータス更新を自動化。<br />
                        シームレスなワークスペースで円滑なコラボレーションを実現します。
                    </p>
                </div>

                <div className="sync-ecosystem">
                    <div className="sync-top-row">
                        <div className="sync-card chat">
                            <div className="feature-icon"><MessageSquare size={28} /></div>
                            <h3>AIチャット</h3>
                            <p>チャット形式でタスクの依頼や進捗を報告</p>
                        </div>
                        <div className="sync-card board">
                            <div className="feature-icon"><SquareKanbanDashed size={28} /></div>
                            <h3>インタラクティブボード</h3>
                            <p>ボード形式でタスクを管理</p>
                        </div>
                    </div>

                    <div className="agent-arrows">
                        <div className="arrow-path left">
                            <ArrowUp size={32} className="arrow-icon" />
                            <div className="path-line"></div>
                        </div>
                        <div className="arrow-path right">
                            <ArrowUp size={32} className="arrow-icon" />
                            <div className="path-line"></div>
                        </div>
                    </div>

                    <div className="sync-foundation">
                        <div className="sync-core">
                            <div className="agent-orb">
                                <Bot size={40} className="agent-icon" />
                                <div className="orb-scanner"></div>
                            </div>
                            <div className="sync-info">
                                <div className="agent-status-badges">
                                    <span className="status-tag"><Search size={12} /> コンテキスト監視中</span>
                                    <span className="status-tag"><RefreshCw size={12} className="spin" /> 同期実行中</span>
                                </div>
                                <h3>Donut AI エージェント</h3>
                                <p>AIが常にチャットとボードを監視。あなたの発言からタスクの状態を読み取り、自動でプロジェクトの整合性を保ちます。</p>
                            </div>
                        </div>
                        <div className="sync-connection-lines">
                            <div className="connection-beam v1"></div>
                            <div className="connection-beam v2"></div>
                            <div className="connection-beam v3"></div>
                        </div>
                    </div>
                </div>
            </main>
        </div>
    );
};

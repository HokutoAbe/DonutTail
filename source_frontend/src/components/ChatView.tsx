import { useState, useRef, useEffect } from 'react'
import { Send, Bot, User, Settings2, ChevronDown, ChevronUp, X, MessageSquare, ExternalLink } from 'lucide-react'
import { getGeminiResponse, saveChatMessage, fetchChatMessages } from '../lib/gemini'
import { StatusBadge } from './database/StatusBadge'
import { useTasks } from '../contexts/TaskContext'
import './ChatView.css'

type Message = {
    id: string
    role: 'user' | 'bot'
    senderName?: string
    content: string
    timestamp: string // Changed to string for localStorage serialization
    channelId: string
    parentId?: string // For thread support
    isFailure?: boolean // To flag analysis failures
}

interface ChatViewProps {
    currentUser: string;
    workspaceId: string;
    workspaceUsers: string[];
    viewMode: string;
    hideFailureMessages: boolean;
}

export function ChatView({ currentUser, workspaceId, workspaceUsers, viewMode, hideFailureMessages }: ChatViewProps) {
    // Load initial messages from localStorage
    const [allMessages, setAllMessages] = useState<Message[]>([])
    const [isInitialLoading, setIsInitialLoading] = useState(true)

    // Load initial messages from Firestore
    useEffect(() => {
        const loadMessages = async () => {
            setIsInitialLoading(true);
            try {
                const messages = await fetchChatMessages(workspaceId);
                if (messages && messages.length > 0) {
                    setAllMessages(messages);
                } else {
                    // Fallback to initial welcome message
                    setAllMessages([
                        {
                            id: '1',
                            role: 'bot',
                            content: `Workspace #${workspaceId} へようこそ。`,
                            timestamp: new Date().toISOString(),
                            channelId: 'main_channel'
                        }
                    ]);
                }
            } catch (err) {
                console.error("Failed to fetch messages from Firestore:", err);
            } finally {
                setIsInitialLoading(false);
            }
        };
        if (viewMode === 'chat') {
            loadMessages();
        }
    }, [workspaceId, viewMode]);

    const [channelInput, setChannelInput] = useState('')
    const [threadInput, setThreadInput] = useState('')
    const [isLoading, setIsLoading] = useState(false)
    const [globalThreadId] = useState('main_channel')
    const [selectedThreadId, setSelectedThreadId] = useState<string | null>(null)
    const { tasks: dbTasks, refreshTasks } = useTasks()

    // Fetch task data to sync with threads
    useEffect(() => {
        if (viewMode === 'chat') {
            refreshTasks(workspaceId);
        }
    }, [workspaceId, viewMode, refreshTasks]);

    // Refetch tasks when a thread is opened to keep status fresh
    useEffect(() => {
        if (selectedThreadId) {
            refreshTasks(workspaceId);
        }
    }, [selectedThreadId, workspaceId, refreshTasks]);

    const activeUser = currentUser; // Use the prop from App.tsx
    const [showSettings, setShowSettings] = useState(false)
    const [mentionPane, setMentionPane] = useState<'channel' | 'thread' | null>(null)
    const [suggestions, setSuggestions] = useState<string[]>([])
    const [mentionIndex, setMentionIndex] = useState(0)
    const messagesEndRef = useRef<HTMLDivElement>(null)
    const channelRef = useRef<HTMLTextAreaElement>(null)
    const threadRef = useRef<HTMLTextAreaElement>(null)

    // Sync with localStorage as a backup
    useEffect(() => {
        if (allMessages.length > 0) {
            localStorage.setItem(`chat_messages_${workspaceId}`, JSON.stringify(allMessages))
        }
    }, [allMessages, workspaceId])

    // Filter messages for current view while respecting hideFailureMessages option
    const filterFailures = (msgs: Message[]) => {
        if (!hideFailureMessages) return msgs;
        return msgs.filter(m => !m.isFailure);
    };

    const channelMessages = filterFailures(allMessages.filter(m => m.channelId === globalThreadId && !m.parentId))
    const threadMessages = selectedThreadId
        ? filterFailures(allMessages.filter(m => m.id === selectedThreadId || m.parentId === selectedThreadId))
        : []

    const scrollToBottom = () => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
    }

    useEffect(() => {
        scrollToBottom()
    }, [allMessages, selectedThreadId, globalThreadId])

    // Auto-resize textarea logic
    useEffect(() => {
        [channelRef, threadRef].forEach(ref => {
            const el = ref.current;
            if (el && el.offsetParent !== null) { // Only resize if visible
                el.style.height = 'auto'
                const scrollHeight = el.scrollHeight
                if (scrollHeight > 0) {
                    el.style.height = `${scrollHeight}px`
                }

                // Toggle overflow based on max-height (200px defined in CSS)
                if (scrollHeight > 190) { // Slight buffer before 200px
                    el.style.overflowY = 'auto'
                } else {
                    el.style.overflowY = 'hidden'
                }
            }
        })
    }, [channelInput, threadInput, selectedThreadId, viewMode])

    // Suggestion logic for Channel
    useEffect(() => {
        const cursorPosition = channelRef.current?.selectionStart || 0
        const textBeforeCursor = channelInput.slice(0, cursorPosition)
        const mentionMatch = textBeforeCursor.match(/@([^\s@!?,.:;()\[\]{}'"]*)$/)

        if (mentionMatch) {
            const query = mentionMatch[1].toLowerCase()
            const filtered = workspaceUsers.filter(u => u.toLowerCase().startsWith(query))
            if (filtered.length > 0) {
                setSuggestions(filtered)
                setMentionPane('channel')
                setMentionIndex(0)
            } else {
                setMentionPane(prev => prev === 'channel' ? null : prev)
            }
        } else {
            setMentionPane(prev => prev === 'channel' ? null : prev)
        }
    }, [channelInput])

    // Suggestion logic for Thread
    useEffect(() => {
        if (!selectedThreadId) return
        const cursorPosition = threadRef.current?.selectionStart || 0
        const textBeforeCursor = threadInput.slice(0, cursorPosition)
        const mentionMatch = textBeforeCursor.match(/@([^\s@!?,.:;()\[\]{}'"]*)$/)

        if (mentionMatch) {
            const query = mentionMatch[1].toLowerCase()
            const filtered = workspaceUsers.filter(u => u.toLowerCase().startsWith(query))
            if (filtered.length > 0) {
                setSuggestions(filtered)
                setMentionPane('thread')
                setMentionIndex(0)
            } else {
                setMentionPane(prev => prev === 'thread' ? null : prev)
            }
        } else {
            setMentionPane(prev => prev === 'thread' ? null : prev)
        }
    }, [threadInput, selectedThreadId])

    const handleSend = async (isThread: boolean = false) => {
        const input = isThread ? threadInput : channelInput
        if (!input.trim() || isLoading) return

        const currentChannelId = globalThreadId
        const currentSenderName = activeUser
        const parentId = isThread ? selectedThreadId || undefined : undefined

        const userMsg: Message = {
            id: Date.now().toString(),
            role: 'user',
            senderName: currentSenderName,
            content: input,
            timestamp: new Date().toISOString(),
            channelId: currentChannelId,
            parentId: parentId
        }

        setAllMessages(prev => [...prev, userMsg])
        if (isThread) {
            setThreadInput('')
        } else {
            setChannelInput('')
        }

        setIsLoading(true)

        try {
            // Context for Gemini: messages in current channel/thread
            const contextMessages = isThread
                ? allMessages.filter(m => m.parentId === selectedThreadId || m.id === selectedThreadId)
                : allMessages.filter(m => m.channelId === globalThreadId && !m.parentId)

            // Add the current user message to context explicitly
            const history = [...contextMessages, userMsg]
                .map(m => ({
                    role: (m.role === 'user' ? 'user' : 'model') as 'user' | 'model',
                    parts: [{ text: m.content }]
                }))

            // Use parentId as the thread ID for backend. 
            // If it's a channel message, the message's own ID becomes the thread ID (head of thread).
            const backendThreadId = parentId || userMsg.id
            const aiData = await getGeminiResponse(input, history, backendThreadId, currentSenderName, workspaceId)

            let aiContent = aiData;
            let isFailureMsg = false;
            if (typeof aiData === 'object') {
                if (aiData.description) {
                    aiContent = `【解析結果】\nボール保持者: ${aiData.current_owner}\n状態: ${aiData.status}\n内容: ${aiData.description}\n期限: ${aiData.deadline || 'なし'}`;
                } else if (aiData.failure_reason) {
                    aiContent = `【解析失敗】\n理由: ${aiData.failure_reason}`;
                    isFailureMsg = true;
                }
            }

            const botMsg: Message = {
                id: (Date.now() + 1).toString(),
                role: 'bot',
                content: aiContent,
                timestamp: new Date().toISOString(),
                channelId: currentChannelId,
                parentId: parentId || userMsg.id,
                isFailure: isFailureMsg
            }

            // Save both user and bot messages to Firestore
            await saveChatMessage(workspaceId, userMsg);
            await saveChatMessage(workspaceId, botMsg);

            setAllMessages(prev => {
                const next = [...prev, botMsg]
                // For channel messages, we automatically open the thread for the AI's response
                if (!isThread) {
                    setSelectedThreadId(userMsg.id)
                }
                return next
            })
            refreshTasks(workspaceId)
        } catch (error) {
            console.error("Chat error:", error)
        } finally {
            setIsLoading(false)
        }
    }

    const insertMention = (user: string, isThread: boolean) => {
        const activeRef = isThread ? threadRef : channelRef
        const currentInput = isThread ? threadInput : channelInput
        const cursorPosition = activeRef.current?.selectionStart || 0
        const textBeforeCursor = currentInput.slice(0, cursorPosition)
        const textAfterCursor = currentInput.slice(cursorPosition)
        const lastAtIndex = textBeforeCursor.lastIndexOf('@')

        const newValue = textBeforeCursor.slice(0, lastAtIndex) + '@' + user + ' ' + textAfterCursor

        if (isThread) {
            setThreadInput(newValue)
        } else {
            setChannelInput(newValue)
        }

        setMentionPane(null)

        setTimeout(() => {
            if (activeRef.current) {
                const newPos = lastAtIndex + user.length + 2
                activeRef.current.focus()
                activeRef.current.setSelectionRange(newPos, newPos)
            }
        }, 0)
    }

    const handleKeyDown = (e: React.KeyboardEvent, isThread: boolean) => {
        const currentPane = isThread ? 'thread' : 'channel'
        if (mentionPane === currentPane) {
            if (e.key === 'ArrowDown') {
                e.preventDefault()
                setMentionIndex(prev => (prev + 1) % suggestions.length)
                return
            }
            if (e.key === 'ArrowUp') {
                e.preventDefault()
                setMentionIndex(prev => (prev - 1 + suggestions.length) % suggestions.length)
                return
            }
            if (e.key === 'Enter' || e.key === 'Tab') {
                e.preventDefault()
                insertMention(suggestions[mentionIndex], isThread)
                return
            }
            if (e.key === 'Escape') {
                setMentionPane(null)
                return
            }
        }

        if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
            e.preventDefault()
            handleSend(isThread)
        }
    }

    const renderMessageContent = (content: string) => {
        // Match mentions that look like @username, supporting Japanese and other characters
        const parts = content.split(/(@[^\s@!?,.:;()\[\]{}'"]+)/g)
        return parts.map((part, i) => {
            if (part.startsWith('@')) {
                const userName = part.slice(1).toLowerCase()
                // Use case-insensitive search to be more robust
                const match = workspaceUsers.find(u => u.trim().toLowerCase() === userName.trim())
                if (match) {
                    const isMe = match.trim().toLowerCase() === activeUser.trim().toLowerCase();
                    return <span key={i} className={`mention ${isMe ? 'mention-me' : ''}`}>{part}</span>
                }
            }
            return part
        })
    }

    return (
        <div className="chat-layout">
            <div className={`chat-layout-main ${selectedThreadId ? 'has-thread' : ''}`}>
                <div className="chat-wrapper">
                    {renderHeader(false)}
                    {renderMessages(channelMessages)}
                    {renderInputArea(false)}
                </div>
            </div>

            {selectedThreadId && (
                <div className="chat-layout-thread">
                    <div className="chat-wrapper thread-pane">
                        {renderHeader(true)}
                        {renderMessages(threadMessages)}
                        {renderInputArea(true)}
                    </div>
                </div>
            )}
        </div>
    )

    function renderHeader(isThread: boolean) {
        return (
            <div className="chat-settings">
                <div className="header-top-row">
                    {!isThread ? (
                        <div></div>
                    ) : (
                        <div className="thread-title">
                            <ExternalLink size={16} />
                            <span>スレッド表示</span>
                        </div>
                    )}

                    {isThread && (
                        <button className="close-thread-btn" onClick={() => setSelectedThreadId(null)}>
                            <X size={18} />
                        </button>
                    )}
                </div>

                {isThread && selectedThreadId && (
                    <div className="thread-task-context">
                        {(() => {
                            // Find all records for this thread to determine initial requester
                            const threadRecords = dbTasks.filter(t => t.thread_id === selectedThreadId)
                                .sort((a, b) => new Date(a.last_updated).getTime() - new Date(b.last_updated).getTime());

                            if (threadRecords.length === 0) return null;
                            const task = threadRecords[threadRecords.length - 1]; // Latest

                            return (
                                <div className="task-banner-content">
                                    <div className="task-banner-main">
                                        <StatusBadge status={task.status} />
                                        <div className="task-banner-text">
                                            <div className="task-banner-title">{task.main_goal || '無題のタスク'}</div>
                                            <div className="task-banner-desc">{task.description}</div>
                                        </div>
                                    </div>
                                    <div className="task-banner-side">
                                        <div className="ball-owner-display">
                                            <span className="owner-label">ボール保持者:</span>
                                            <span className={`owner-name ${task.current_owner === currentUser ? 'is-me' : ''}`}>
                                                {task.current_owner === 'None' ? 'なし' : task.current_owner}
                                                {task.current_owner !== 'None' && <span className="ball-icon">🏐</span>}
                                            </span>
                                        </div>
                                    </div>
                                </div>
                            );
                        })()}
                    </div>
                )}
            </div>
        )
    }

    function renderMessages(msgList: Message[]) {
        if (isInitialLoading) {
            return (
                <div className="messages-list">
                    <div className="message-row bot">
                        <div className="avatar"><Bot size={20} /></div>
                        <div className="bubble loading-dots">メッセージを読み込み中...</div>
                    </div>
                </div>
            )
        }
        return (
            <div className="messages-list">
                {msgList.map((msg) => {
                    const isSelf = msg.role === 'user' && msg.senderName === activeUser
                    const isOther = msg.role === 'user' && msg.senderName !== activeUser
                    const isBot = msg.role === 'bot'
                    const rowClass = isSelf ? 'self' : isOther ? 'other' : 'bot'

                    // Determine if this message has thread replies
                    const replyCount = allMessages.filter(m => m.parentId === msg.id).length
                    const isHighlight = selectedThreadId === msg.id

                    return (
                        <div key={msg.id} className={`message-row ${rowClass} ${isHighlight ? 'highlight' : ''}`}>
                            <div className="avatar">
                                {isBot ? <Bot size={20} /> : <User size={20} />}
                            </div>
                            <div className="message-content">
                                {msg.senderName && <div className="sender-name">{msg.senderName}</div>}
                                <div className="bubble">
                                    {(msg.content || '').toString().split('\n').map((line, i) => (
                                        <div key={i} style={{ minHeight: i > 0 ? '0.5em' : '0' }}>
                                            {renderMessageContent(line)}
                                        </div>
                                    ))}
                                    <div className="bubble-actions">
                                        {!selectedThreadId && !msg.parentId && (
                                            <button
                                                className="open-thread-bubble-btn"
                                                onClick={() => setSelectedThreadId(msg.id)}
                                                title="スレッドを表示"
                                            >
                                                <MessageSquare size={12} />
                                                {replyCount > 0 && <span className="reply-count">{replyCount}</span>}
                                            </button>
                                        )}
                                    </div>
                                </div>
                                <div className="message-timestamp">
                                    {new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                </div>
                            </div>
                        </div>
                    )
                })}
                {isLoading && (
                    <div className="message-row bot">
                        <div className="avatar"><Bot size={20} /></div>
                        <div className="bubble loading-dots">入力中...</div>
                    </div>
                )}
                <div ref={messagesEndRef} />
            </div>
        )
    }

    function renderInputArea(isThread: boolean) {
        return (
            <div className="input-area-wrapper">
                <div className="input-container">
                    {mentionPane === (isThread ? 'thread' : 'channel') && (
                        <div className="mention-suggestions">
                            {suggestions.map((s, i) => (
                                <div
                                    key={s}
                                    className={`suggestion-item ${i === mentionIndex ? 'active' : ''}`}
                                    onClick={() => insertMention(s, isThread)}
                                >
                                    @{s}
                                </div>
                            ))}
                        </div>
                    )}
                    <textarea
                        ref={isThread ? threadRef : channelRef}
                        value={isThread ? threadInput : channelInput}
                        onChange={(e) => isThread ? setThreadInput(e.target.value) : setChannelInput(e.target.value)}
                        onKeyDown={(e) => handleKeyDown(e, isThread)}
                        placeholder={`メッセージを入力... ${isThread ? '(スレッド)' : '(チャット)'}`}
                        disabled={isLoading}
                        rows={1}
                    />
                    <button
                        className="send-btn"
                        onClick={() => handleSend(isThread)}
                        disabled={isLoading || !(isThread ? threadInput : channelInput).trim()}
                    >
                        <Send size={20} />
                    </button>
                </div>
            </div>
        )
    }
}

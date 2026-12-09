import {
    createContext,
    useContext,
    Fragment,
    memo,
    useLayoutEffect,
    useRef,
    useState,
} from 'react';
import type { ReactNode } from 'react';
import type { Contact } from '../engine/models/message.ts';
import { dayKey, getMessageLayout, previewLabel } from './chatPresentation.ts';
import type { ChatContact, ChatMessage } from './chatPresentation.ts';
const clock = new Intl.DateTimeFormat('ru', {
    hour: '2-digit',
    minute: '2-digit',
});
const dayFormat = new Intl.DateTimeFormat('ru', {
    day: 'numeric',
    month: 'long',
});
const fullDateFormat = new Intl.DateTimeFormat('ru', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
});
const contains = (text: string, query: string) =>
    text.toLocaleLowerCase('ru').includes(query.trim().toLocaleLowerCase('ru'));
interface Appearance {
    avatar?: string;
    badges?: readonly {
        icon: string;
        label: string;
    }[];
    verified?: boolean;
}
interface Chat {
    contact: ChatContact;
    waiting: boolean;
    typing: boolean;
    choices: {
        text: string;
    }[];
    canIgnore: boolean;
    messages: ChatMessage[];
}
export const AppearanceContext = createContext<Readonly<Record<string, Appearance>>>({});
function dateLabel(date: Date, key: string, today: Date, yesterday: Date) {
    if (key === dayKey(today)) return 'Сегодня';
    if (key === dayKey(yesterday)) return 'Вчера';
    return (date.getFullYear() === today.getFullYear() ? dayFormat : fullDateFormat).format(date);
}
export function TypingIndicator() {
    return (
        <span className="typing" role="status">
            печатает
            <span className="typing-dots" aria-hidden="true">
                <i>.</i>
                <i>.</i>
                <i>.</i>
            </span>
        </span>
    );
}
function Avatar({
    id,
    typing = false,
    online = false,
}: {
    id: string;
    typing?: boolean;
    online?: boolean;
}) {
    const activity = typing ? 'typing' : online ? 'online' : undefined;
    return (
        <span
            className="avatar"
            data-activity={activity}
            title={online ? 'В сети' : undefined}
            role={online ? 'img' : undefined}
            aria-label={online ? 'В сети' : undefined}
            aria-hidden={!online}
        >
            {useContext(AppearanceContext)[id]?.avatar ?? '👤'}
        </span>
    );
}
function ContactName({ contact }: { contact: Contact }) {
    const appearance = useContext(AppearanceContext)[contact.id];
    return (
        <span className="character-name">
            <span className="character-name-text">{contact.name}</span>
            {appearance?.verified && (
                <span
                    className="verified-badge"
                    title="Подтверждённый профиль"
                    role="img"
                    aria-label="Подтверждённый профиль"
                >
                    ✓
                </span>
            )}
            {appearance?.badges?.map(({ icon, label }) => (
                <span
                    className="character-badge"
                    key={label}
                    title={label}
                    role="img"
                    aria-label={label}
                >
                    {icon}
                </span>
            ))}
        </span>
    );
}
function DebugButton({
    onClick,
    open,
    mobile = false,
}: {
    onClick(): void;
    open: boolean;
    mobile?: boolean;
}) {
    return (
        <button
            type="button"
            className={mobile ? 'debug-toggle thread-debug-button' : 'debug-toggle'}
            title="Debug Mode"
            aria-label="Debug Mode"
            aria-pressed={open}
            onClick={onClick}
        >
            <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
                aria-hidden="true"
            >
                <path d="M8 8V7a4 4 0 0 1 8 0v1M9 4 7 2m8 2 2-2M4 8l3 2m-4 4h4m-2 6 3-3m12-9-3 2m4 4h-4m2 6-3-3M12 11v6" />
                <rect x="7" y="8" width="10" height="12" rx="5" />
            </svg>
        </button>
    );
}
interface ContactProps {
    contact: ChatContact;
    preview?: ChatMessage;
    ownPreview: boolean;
    typing: boolean;
    active: boolean;
    unread: number;
    debugRelations?: { respect: number;
        trust: number;
        affinity: number };
    onOpen(id: string): void;
}
export const ContactItem = memo(function ContactItem({
    contact,
    preview,
    ownPreview,
    typing,
    active,
    unread,
    debugRelations,
    onOpen,
}: ContactProps) {
    const [
        entering,
        setEntering
    ] = useState(true);
    const date = preview && new Date(preview.time);
    const today = new Date();
    const yesterday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1);
    return (
        <button
            type="button"
            className={entering ? 'contact appear' : 'contact'}
            aria-current={active}
            onAnimationEnd={(event) => {
                if (event.target === event.currentTarget) setEntering(false);
            }}
            onClick={() => onOpen(contact.id)}
        >
            <Avatar id={contact.id} typing={typing} online={contact.presence === 'online'} />
            <span className="contact-body">
                <span className="contact-top">
                    <ContactName contact={contact} />
                    {date && (
                        <time
                            dateTime={date.toISOString()}
                            title={`${fullDateFormat.format(date)} · ${clock.format(date)}`}
                        >
                            {dayKey(date) === dayKey(today)
                                ? clock.format(date)
                                : dateLabel(date, dayKey(date), today, yesterday)}
                        </time>
                    )}
                </span>
                {debugRelations && (
                    <small className="contact-debug-details">
                        R: {debugRelations.respect} | T: {debugRelations.trust} | A:{' '}
                        {debugRelations.affinity}
                    </small>
                )}
                <span className="contact-bottom">
                    <span data-preview>
                        {typing ? (
                            <TypingIndicator />
                        ) : preview ? (
                            <>
                                {ownPreview && 'Вы: '}
                                {previewLabel(preview)}
                            </>
                        ) : (
                            'Сообщений пока нет'
                        )}
                    </span>
                    {unread > 0 && (
                        <span className="count" aria-label={`Непрочитанных: ${unread}`}>
                            {unread}
                        </span>
                    )}
                </span>
            </span>
        </button>
    );
});
export function Sidebar({
    contacts,
    selected,
    onOpen,
    onDebug,
    debug,
}: {
    contacts: Omit<ContactProps, 'active' | 'onOpen'>[];
    selected: string | null;
    onOpen(id: string): void;
    onDebug(): void;
    debug: boolean;
}) {
    const [
        query,
        setQuery
    ] = useState('');
    const [
        unreadOnly,
        setUnreadOnly
    ] = useState(false);
    const unread = contacts.reduce((total, item) => total + item.unread, 0);
    const visible = contacts.filter(
        (item) => contains(item.contact.name, query) && (!unreadOnly || item.unread > 0),
    );
    return (
        <aside className="sidebar">
            <header className="sidebar-header">
                <h1>Чаты</h1>
                <div className="header-actions">
                    <DebugButton open={debug} onClick={onDebug} />
                </div>
            </header>
            <label className="search">
                <span aria-hidden="true" />
                <input
                    type="search"
                    aria-label="Поиск чатов"
                    placeholder="Поиск чатов"
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                />
            </label>
            <div className="filters" role="group" aria-label="Фильтр чатов">
                <button
                    type="button"
                    aria-pressed={!unreadOnly}
                    onClick={() => setUnreadOnly(false)}
                >
                    Все
                </button>
                <button type="button" aria-pressed={unreadOnly} onClick={() => setUnreadOnly(true)}>
                    Непрочитанные
                    {unread > 0 && (
                        <span className="count" aria-label={`Непрочитанных: ${unread}`}>
                            {unread}
                        </span>
                    )}
                </button>
            </div>
            <div className="contacts">
                {contacts.map((item) => (
                    <div
                        className="contact-slot"
                        key={item.contact.id}
                        hidden={!visible.includes(item)}
                    >
                        <ContactItem
                            {...item}
                            active={selected === item.contact.id}
                            onOpen={onOpen}
                        />
                    </div>
                ))}
                {!visible.length && (
                    <p className="no-contacts">
                        {query
                            ? 'Ничего не найдено'
                            : unreadOnly
                                ? 'Нет непрочитанных чатов'
                                : 'Чатов пока нет'}
                    </p>
                )}
            </div>
        </aside>
    );
}
export function ChatHeader({
    chat,
    onBack,
    onDebug,
    debug,
    searchOpen,
    onSearch,
}: {
    chat: Chat & {
        contact: ChatContact;
    };
    onBack(): void;
    onDebug(): void;
    debug: boolean;
    searchOpen: boolean;
    onSearch(): void;
}) {
    return (
        <header className="thread-header">
            <button
                type="button"
                className="back"
                title="К списку чатов"
                aria-label="К списку чатов"
                onClick={onBack}
            >
                <span aria-hidden="true" />
            </button>
            <div className="person">
                <Avatar
                    id={chat.contact.id}
                    typing={chat.typing}
                    online={chat.contact.presence === 'online'}
                />
                <div className="person-copy">
                    <h2 id="thread-title">
                        <ContactName contact={chat.contact} />
                    </h2>
                    <div className="person-status">
                        {chat.typing ? (
                            <TypingIndicator />
                        ) : chat.contact.presence === 'online' ? (
                            'В сети'
                        ) : chat.contact.presence === 'offline' ? (
                            'Не в сети'
                        ) : null}
                    </div>
                </div>
            </div>
            <div className="thread-actions">
                <DebugButton open={debug} onClick={onDebug} mobile />
                <button
                    type="button"
                    className="thread-search-button"
                    title="Поиск в переписке"
                    aria-label="Поиск в переписке"
                    aria-expanded={searchOpen}
                    onClick={onSearch}
                >
                    <span className="search-icon" aria-hidden="true" />
                </button>
            </div>
        </header>
    );
}
export function ContactCard({ contact, onOpen }: { contact: Contact;
    onOpen(id: string): void }) {
    return (
        <button
            type="button"
            className="message-contact"
            onClick={() => onOpen(contact.id)}
            title="Открыть чат"
        >
            <Avatar id={contact.id} />
            <span className="contact-card-copy">
                <ContactName contact={contact} />
                <span>Открыть чат</span>
            </span>
            <span className="contact-card-chevron" aria-hidden="true" />
        </button>
    );
}
export const MessageBubble = memo(function MessageBubble({
    message,
    outgoing,
    fresh,
    onOpen,
    attachment,
}: {
    message: ChatMessage;
    outgoing: boolean;
    fresh: boolean;
    onOpen(id: string): void;
    attachment?: ReactNode;
}) {
    const [
        entering,
        setEntering
    ] = useState(fresh);
    return (
        <article
            className={entering ? 'message appear' : 'message'}
            data-direction={outgoing ? 'outgoing' : 'incoming'}
            onAnimationEnd={(event) => {
                if (event.target === event.currentTarget) setEntering(false);
            }}
        >
            {message.image && (
                <img
                    className="message-image"
                    src={message.image.src}
                    alt={message.image.alt}
                    width={message.image.width}
                    height={message.image.height}
                />
            )}
            {message.text && <p>{message.text}</p>}
            {message.contact && <ContactCard contact={message.contact} onOpen={onOpen} />}
            {attachment}
            {!!message.reactions?.length && (
                <div className="message-reactions" aria-label="Реакции">
                    {message.reactions.map(({ emoji, count }) => (
                        <span key={emoji}>
                            {emoji} <b>{count}</b>
                        </span>
                    ))}
                </div>
            )}
            <span className="message-meta">
                <time dateTime={new Date(message.time).toISOString()}>
                    {clock.format(message.time)}
                </time>
            </span>
        </article>
    );
});
export function MessageList({
    chat,
    player,
    query,
    onOpen,
    renderAttachment,
}: {
    chat: Chat;
    player: string;
    query: string;
    onOpen(id: string): void;
    renderAttachment?(message: ChatMessage, fresh: boolean): ReactNode;
}) {
    const timeline = useRef<HTMLDivElement>(null);
    const follow = useRef(true);
    const initial = useRef(chat.messages.at(-1)?.messageId ?? 0);
    const visible = chat.messages.filter((message) => contains(message.text, query));
    const layout = getMessageLayout(visible);
    const last = chat.messages.at(-1)?.messageId;
    const today = new Date();
    const yesterday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1);
    const choicesKey = JSON.stringify([
        chat.waiting,
        chat.choices,
        chat.canIgnore
    ]);
    const previous = useRef<{
        last?: number;
        height: number;
        choicesKey: string;
    } | null>(null);
    useLayoutEffect(() => {
        const node = timeline.current!;
        const height = node.clientHeight;
        const changedHeight = previous.current?.height !== height;
        if (
            follow.current &&
            (changedHeight ||
                previous.current?.last !== last ||
                previous.current?.choicesKey !== choicesKey)
        ) {
            const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
            node.scrollTo({
                top: node.scrollHeight,
                behavior: changedHeight || reduceMotion ? 'instant' : 'smooth',
            });
        }
        node.toggleAttribute('data-scrolled', node.scrollTop > 4);
        previous.current = {
            height,
            last,
            choicesKey,
        };
    });
    return (
        <div
            ref={timeline}
            className="timeline"
            role="log"
            aria-label="История переписки"
            tabIndex={0}
            onScroll={(event) => {
                const node = event.currentTarget;
                follow.current = node.scrollHeight - node.scrollTop - node.clientHeight < 48;
                node.toggleAttribute('data-scrolled', node.scrollTop > 4);
            }}
        >
            {visible.length === 0 && (
                <div className="thread-empty">
                    <Avatar id={chat.contact.id} />
                    <strong>
                        {query.trim() ? 'Ничего не найдено' : 'Здесь пока нет сообщений'}
                    </strong>
                    {!query.trim() && chat.choices.length > 0 && (
                        <p>Выберите реплику, чтобы начать разговор.</p>
                    )}
                </div>
            )}
            {chat.messages.map((message) => {
                const date = new Date(message.time);
                const placement = layout.get(message.messageId);
                const outgoing = message.sender === player;
                const fresh = message.messageId > initial.current;
                return (
                    <Fragment key={message.messageId}>
                        {placement?.newDay && (
                            <time className="day" dateTime={placement.key}>
                                {dateLabel(date, placement.key, today, yesterday)}
                            </time>
                        )}
                        {placement?.newEpisode && (
                            <time className="day episode" dateTime={date.toISOString()}>
                                {clock.format(date)}
                            </time>
                        )}
                        <div
                            className="message-slot"
                            hidden={!placement}
                            data-group={placement?.group}
                            data-direction={outgoing ? 'outgoing' : 'incoming'}
                        >
                            <MessageBubble
                                message={message}
                                outgoing={outgoing}
                                fresh={fresh}
                                onOpen={onOpen}
                                attachment={renderAttachment?.(message, fresh)}
                            />
                        </div>
                    </Fragment>
                );
            })}
        </div>
    );
}

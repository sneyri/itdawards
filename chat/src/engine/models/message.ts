export interface Contact {
    id: string;
    name: string;
}

export interface HistoryMessage {
    type: 'message';
    time: number;
    messageId: number;
    sender: string;
    target: string;
    text: string;
    contact?: Contact;
}

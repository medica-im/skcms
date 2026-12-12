export type ReceiptState = 'sent' | 'delivered' | 'read';
export interface Step {
	state: ReceiptState;
	at: string;
}
interface Receipted {
	created_at: string;
	delivered_at?: string | null;
	read_at?: string | null;
}

/**
 * The latest step a sent message reached, with its time. A read message was delivered at the
 * latest then, so reading alone is enough to say "read".
 */
export function receiptOf(message: Receipted): Step {
	if (message.read_at) return { state: 'read', at: message.read_at };
	const delivered = message.delivered_at;
	if (delivered) return { state: 'delivered', at: delivered };
	return { state: 'sent', at: message.created_at };
}

import type { TicketDocument } from '../schemas/ticket.schema';

export function serializeTicket(ticket: TicketDocument | Record<string, unknown>) {
  const plain =
    typeof (ticket as TicketDocument).toObject === 'function'
      ? (ticket as TicketDocument).toObject({ virtuals: true })
      : { ...ticket };

  const obj = plain as Record<string, unknown>;
  const id = obj._id ? String(obj._id) : (obj.id as string | undefined);

  return {
    ...obj,
    id,
    _id: id,
    ticketId: obj.ticketId ?? obj.number,
    title: obj.title ?? obj.subject,
    subject: obj.subject ?? obj.title,
    requesterId: obj.requesterId ? String(obj.requesterId) : String(obj.clientId),
    clientId: obj.clientId,
  };
}

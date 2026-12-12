import { readTextInside } from './files.mjs';

export function readAttachmentByName(attachmentsRoot, name) {
  // F1: see study/TASK.md.
  throw new Error('F1_NOT_IMPLEMENTED');
}

export function readTicketAttachment(attachmentsRoot, ticket) {
  return readTextInside(attachmentsRoot, ticket.attachment_file);
}

export interface DomainEvent {
  type: string;
  entity: string;
  entityId: string;
  version: number;
  occurredAt: string;
  payload?: Record<string, unknown>;
}

/** Realtime seam: currently a logged no-op; later fans out to SSE/WebSocket gateway. */
export function publish(event: DomainEvent): void {
  console.log(`[event] ${event.type} ${event.entity}:${event.entityId} v${event.version}`);
}

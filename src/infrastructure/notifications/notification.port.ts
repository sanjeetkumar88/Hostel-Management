export interface SendNotificationInput {
  channel: "in_app" | "email" | "whatsapp";
  recipient: string;
  title: string;
  message: string;
}

export interface NotificationPort {
  send(input: SendNotificationInput): Promise<{ delivered: boolean; errorMessage?: string }>;
}

export class MockNotificationAdapter implements NotificationPort {
  async send(): Promise<{ delivered: boolean; errorMessage?: string }> {
    return { delivered: true };
  }
}

export function getNotificationAdapter(): NotificationPort {
  return new MockNotificationAdapter();
}

/**
 * Delivery channels supported by the notification helper.
 */
export enum NotificationChannel {
  /** Store the notification in the recipient's in-app inbox. */
  Inbox = 'inbox',
  /** Send the notification as a transactional email. */
  Email = 'email',
  /** Deliver the notification through mobile push. */
  Push = 'push'
}

/**
 * Delivery priority used by the notification queue.
 */
export type NotificationPriority = 'low' | 'normal' | 'urgent';

/**
 * Options accepted by {@link notify}.
 */
export interface NotificationOptions {
  /** Recipient identifier, for example a user ID or email address. */
  recipient: string;
  /** Delivery channel. Defaults to {@link NotificationChannel.Inbox}. */
  channel?: NotificationChannel;
  /** Queue priority. Defaults to `'normal'`. */
  priority?: NotificationPriority;
  /**
   * Values used to replace `{placeholder}` tokens in the message template.
   * Missing placeholders cause `notify` to throw a `RangeError`.
   */
  variables?: Record<string, string>;
  /** Optional deduplication key. Messages with the same key are delivered once. */
  dedupeKey?: string;
}

/**
 * Default options merged into every notification before user overrides.
 */
export const defaultNotificationOptions: Required<
  Pick<NotificationOptions, 'channel' | 'priority'>
> = {
  /** Default delivery channel for new notifications. */
  channel: NotificationChannel.Inbox,
  /** Default queue priority for new notifications. */
  priority: 'normal'
};

/**
 * Reusable descriptor returned by {@link formatNotificationBatch}.
 */
export interface NotificationBatch {
  /** Recipient identifiers that will receive the message. */
  recipients: string[];
  /** Template used for every recipient. */
  template: string;
}

/**
 * Replaces `{name}` tokens in a message template.
 *
 * @param template - Message template containing placeholders.
 * @param variables - Values keyed by placeholder name.
 * @returns {string} The rendered message.
 * @throws {RangeError} When a placeholder has no matching variable.
 *
 * @internal
 */
export function renderTemplate(
  template: string,
  variables: Record<string, string> = {}
): string {
  return template.replace(/\{(\w+)\}/g, (_match, key: string) => {
    if (!(key in variables)) {
      throw new RangeError(`Missing value for placeholder "${key}"`);
    }
    return variables[key];
  });
}

/**
 * Formats a template for several recipients so it can be reused by a sender.
 *
 * @param template - Message template shared by every recipient.
 * @param recipients - Recipient identifiers to target.
 * @returns {NotificationBatch} A reusable batch descriptor.
 * @throws {RangeError} When `recipients` is empty.
 * @see notify
 * @deprecated Build a {@link NotificationBatch} directly and loop over it instead.
 */
export function formatNotificationBatch(
  template: string,
  recipients: string[]
): NotificationBatch {
  if (recipients.length === 0) {
    throw new RangeError('At least one recipient is required');
  }
  return { recipients: [...recipients], template };
}

/**
 * Formats and queues a notification for a single recipient.
 *
 * Placeholders in `template` such as `{name}` are replaced from
 * `options.variables` before the message enters the delivery queue. Use
 * {@link formatNotificationBatch} when the same message should be sent to
 * several recipients.
 *
 * @param template - Message template, for example `Hello {name}`.
 * @param options - Recipient, channel, priority, and template variables.
 * @returns {Promise<string>} Identifier of the queued notification.
 * @throws {RangeError} When the template is empty or a placeholder is missing.
 * @throws {TypeError} When `options.recipient` is empty.
 * @example
 * ```ts
 * const id = await notify('Hello {name}', {
 *   recipient: 'user-42',
 *   channel: NotificationChannel.Inbox,
 *   variables: { name: 'Ada' }
 * });
 * ```
 * @see formatNotificationBatch
 * @since 1.0.0
 */
export async function notify(
  template: string,
  options: NotificationOptions
): Promise<string> {
  if (!template.trim()) {
    throw new RangeError('Notification template must not be empty');
  }
  if (!options.recipient.trim()) {
    throw new TypeError('Notification recipient is required');
  }
  const message = renderTemplate(template, options.variables);
  const channel = options.channel ?? defaultNotificationOptions.channel;
  return `${channel}:${options.recipient}:${message.length}`;
}

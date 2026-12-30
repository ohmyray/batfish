# Notification API

API reference generated from the JSDoc comments in `src/lib/notifications.ts`. Edit the source comments rather than the generated page; `docsApiPlugin` regenerates this file before builds and while `batfish start` is running.

*This page is generated from TypeScript source JSDoc comments by `npm run build-docs`. Do not edit it by hand; update the source comments and regenerate it.*

## Functions

Delivery helpers with parameters, return values, thrown errors, and examples.

### `notify`

Formats and queues a notification for a single recipient.

Placeholders in `template` such as `{name}` are replaced from `options.variables` before the message enters the delivery queue. Use `formatNotificationBatch` when the same message should be sent to several recipients.

```ts
notify(
  template: string,
  options: NotificationOptions
): Promise<string>
```

**Parameters**

- `template` — Message template, for example `Hello {name}`.
- `options` — Recipient, channel, priority, and template variables.

**Returns** `Promise<string>` — Identifier of the queued notification.

**Throws**

- `RangeError` — When the template is empty or a placeholder is missing.
- `TypeError` — When `options.recipient` is empty.

**Example**

```ts
const id = await notify('Hello {name}', {
  recipient: 'user-42',
  channel: NotificationChannel.Inbox,
  variables: { name: 'Ada' }
});
```

**See also**

- formatNotificationBatch

**Since** `1.0.0`

### `formatNotificationBatch`

> **Deprecated:** Build a `NotificationBatch` directly and loop over it instead.

Formats a template for several recipients so it can be reused by a sender.

```ts
formatNotificationBatch(
  template: string,
  recipients: string[]
): NotificationBatch
```

**Parameters**

- `template` — Message template shared by every recipient.
- `recipients` — Recipient identifiers to target.

**Returns** `NotificationBatch` — A reusable batch descriptor.

**Throws**

- `RangeError` — When `recipients` is empty.

**See also**

- notify

## Enumerations

Delivery channels used by notifications.

### `NotificationChannel`

Delivery channels supported by the notification helper.

| Member | Value | Description |
| --- | --- | --- |
| `Inbox` | `'inbox'` | Store the notification in the recipient's in-app inbox. |
| `Email` | `'email'` | Send the notification as a transactional email. |
| `Push` | `'push'` | Deliver the notification through mobile push. |

## Types and defaults

Option shapes and default values shared by the notification helpers.

### `NotificationPriority`

Delivery priority used by the notification queue.

```ts
type NotificationPriority = 'low' | 'normal' | 'urgent';
```

### `NotificationOptions`

Options accepted by `notify`.

| Member | Type / Signature | Description |
| --- | --- | --- |
| `recipient` | `string` | Recipient identifier, for example a user ID or email address. |
| `channel?` | `NotificationChannel` | Delivery channel. Defaults to `NotificationChannel.Inbox`. |
| `priority?` | `NotificationPriority` | Queue priority. Defaults to `'normal'`. |
| `variables?` | `Record<string, string>` | Values used to replace `{placeholder}` tokens in the message template. Missing placeholders cause `notify` to throw a `RangeError`. |
| `dedupeKey?` | `string` | Optional deduplication key. Messages with the same key are delivered once. |

### `NotificationBatch`

Reusable descriptor returned by `formatNotificationBatch`.

| Member | Type / Signature | Description |
| --- | --- | --- |
| `recipients` | `string[]` | Recipient identifiers that will receive the message. |
| `template` | `string` | Template used for every recipient. |

### `defaultNotificationOptions`

Default options merged into every notification before user overrides.

**Properties**

| Property | Value | Description |
| --- | --- | --- |
| `channel` | `NotificationChannel.Inbox` | Default delivery channel for new notifications. |
| `priority` | `'normal'` | Default queue priority for new notifications. |

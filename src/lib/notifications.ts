import { Resend } from 'resend'

const resend = process.env.RESEND_API_KEY ? new Resend(process.env.RESEND_API_KEY) : null

export interface GovernanceGateNotification {
  projectId: string
  projectName: string
  runId: string
  approvalUrl: string
}

export async function notifyGovernanceGate(payload: GovernanceGateNotification) {
  await Promise.allSettled([
    sendSlackNotification(payload),
    sendEmailNotification(payload),
  ])
}

async function sendSlackNotification(payload: GovernanceGateNotification) {
  const webhookUrl = process.env.SLACK_WEBHOOK_URL
  if (!webhookUrl) return

  await fetch(webhookUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      text: `:robot_face: *AI Factory — Governance Gate Review Required*`,
      blocks: [
        {
          type: 'section',
          text: {
            type: 'mrkdwn',
            text: `*Project:* ${payload.projectName}\n*Run ID:* ${payload.runId}\n\nStep 11 (Governance Gate) is awaiting human review before the pipeline can continue.`,
          },
        },
        {
          type: 'actions',
          elements: [
            {
              type: 'button',
              text: { type: 'plain_text', text: 'Review & Approve' },
              style: 'primary',
              url: payload.approvalUrl,
            },
          ],
        },
      ],
    }),
  })
}

async function sendEmailNotification(payload: GovernanceGateNotification) {
  if (!resend) return

  const to = process.env.NOTIFICATION_TO_EMAIL
  const from = process.env.NOTIFICATION_FROM_EMAIL ?? 'ai-factory@yourorg.com'
  if (!to) return

  await resend.emails.send({
    from,
    to,
    subject: `[AI Factory] Governance Gate — ${payload.projectName}`,
    html: `
      <h2>AI Factory — Governance Gate Review Required</h2>
      <p><strong>Project:</strong> ${payload.projectName}</p>
      <p><strong>Run ID:</strong> ${payload.runId}</p>
      <p>Step 11 (Governance Gate) is paused and requires your review before the automated pipeline can continue.</p>
      <p><a href="${payload.approvalUrl}" style="background:#2563eb;color:#fff;padding:10px 20px;text-decoration:none;border-radius:6px;display:inline-block;">Review &amp; Approve</a></p>
    `,
  })
}

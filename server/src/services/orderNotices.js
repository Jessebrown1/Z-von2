import { sendEmail } from './email.js';
import { createNotification } from '../store/notifications.js';
import { getUserById } from '../store/users.js';

/*
  Tells the customer their order has been packed: a message under the bell
  in the shop (signed-in customers) and an email. Delivery is arranged by
  the team directly, so the message says we'll be in touch rather than
  offering tracking. Never throws: a failed notice must not block the admin.
*/
export async function notifyOrderPacked(order, frontendBase) {
  const user = order.userId ? await getUserById(order.userId).catch(() => null) : null;
  const ship = order.shippingAddress || {};
  const firstName = user?.firstName || ship.firstName || '';
  const hi = firstName ? `Hi ${firstName},` : 'Hi,';
  const title = 'Your order is packed';
  const body = `Order ${order.reference} is packed and ready. We'll contact you shortly to arrange delivery and confirm the delivery fee.`;
  const link = '/account/orders';

  const results = { inApp: false, email: false };

  if (order.userId) {
    try {
      await createNotification({ userId: order.userId, title, body, link, orderReference: order.reference });
      results.inApp = true;
    } catch (err) {
      console.error('Could not save packed notification:', err.message);
    }
  }

  try {
    const url = `${frontendBase}${link}`;
    const text = [hi, '', `Good news: your Jesse Brown order ${order.reference} is packed.`, "We'll contact you shortly to arrange delivery and confirm the delivery fee.", '', `See your orders: ${url}`, '', 'Jesse Brown'].join('\n');
    const html = `
  <div style="background:#0a0a0a;padding:40px 16px;font-family:Helvetica,Arial,sans-serif;color:#e9e5dd">
    <div style="max-width:480px;margin:0 auto;background:#111110;border:1px solid #3a3220;border-radius:8px;padding:36px 32px">
      <p style="margin:0 0 24px;font-family:Georgia,serif;font-size:24px;font-style:italic;letter-spacing:1px;color:#e8c98a">Jesse Brown</p>
      <p style="margin:0 0 12px;font-size:15px">${hi}</p>
      <p style="margin:0 0 12px;font-family:Georgia,serif;font-size:26px;color:#e8c98a">Your order is packed.</p>
      <p style="margin:0 0 24px;font-size:15px;line-height:1.6;color:#b9b4a8">
        Order <strong style="color:#e9e5dd">${order.reference}</strong> is packed and ready. We'll contact you shortly to arrange delivery and confirm the delivery fee.
      </p>
      <a href="${url}" style="display:inline-block;padding:14px 26px;border-radius:999px;background:#c9a961;color:#14110b;text-decoration:none;font-size:13px;font-weight:bold;letter-spacing:1px">VIEW MY ORDERS</a>
    </div>
  </div>`;
    const sent = await sendEmail({ to: order.email, subject: 'Your Jesse Brown order is packed', text, html });
    results.email = Boolean(sent?.sent);
  } catch (err) {
    console.error('Could not send packed email:', err.message);
  }

  return results;
}

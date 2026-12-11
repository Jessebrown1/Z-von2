import { Link } from 'react-router-dom';
import './LegalPage.css';

/*
  Privacy Policy and Terms of Service. Written as a sensible starting point
  for a small online clothing store in Ghana; have them reviewed before
  relying on them, and update CONTACT_EMAIL / UPDATED when anything changes.
*/
const CONTACT_EMAIL = 'jnbentum@gmail.com';
const UPDATED = '1 December 2026';

const PRIVACY = [
  {
    heading: 'Who we are',
    body: [
      'Jesse Brown is an online clothing store based in Ghana. This policy explains what information we collect when you use our website, why we collect it, and the choices you have.',
    ],
  },
  {
    heading: 'What we collect',
    list: [
      'Account details: your name, email address and, if you choose, your phone number.',
      'Sign in with Google: if you use it, Google shares your name, email address and profile picture with us. We never see your Google password.',
      'Orders: the items you buy, your delivery address and delivery notes.',
      'Payments: card and mobile money payments are handled by Paystack on their own secure checkout. We never see or store your card details.',
      'Activity on the site: pieces you view, save to your wishlist or choose by mood, so we can personalise recommendations.',
    ],
  },
  {
    heading: 'How we use it',
    list: [
      'To create and secure your account and keep you signed in.',
      'To process, deliver and support your orders.',
      'To send emails you need, such as order updates and password reset links.',
      'To recommend pieces you might like.',
    ],
    after: ['We do not sell your personal information.'],
  },
  {
    heading: 'Try It On',
    body: [
      'The Try It On mirror runs entirely in your browser. Your camera feed and any photo you upload stay on your device and are never sent to us.',
    ],
  },
  {
    heading: 'Who we share it with',
    list: [
      'Paystack, to take payments.',
      'Delivery partners, who need your name, phone number and address to deliver your order.',
      'Service providers that host our website, database and images, and send our emails, only as needed to run the store.',
    ],
  },
  {
    heading: 'Cookies and storage',
    body: [
      'We use your browser’s storage to keep you signed in, remember your cart and remember your light or dark theme. We do not use advertising cookies.',
    ],
  },
  {
    heading: 'Your choices',
    body: [
      `You can ask us to show you, correct or delete the personal information we hold about you by emailing ${CONTACT_EMAIL}. If you signed in with Google, you can also remove Jesse Brown’s access at any time from your Google Account settings.`,
    ],
  },
  {
    heading: 'Keeping it safe and how long we keep it',
    body: [
      'Passwords are stored in scrambled (hashed) form and connections to our site are encrypted. We keep order records as long as needed for accounting and returns, and account details until you ask us to delete them.',
    ],
  },
  {
    heading: 'Changes',
    body: ['If we change this policy we will update the date at the top of this page.'],
  },
];

const TERMS = [
  {
    heading: 'Using Jesse Brown',
    body: [
      'By using this website or placing an order you agree to these terms. You must give accurate details when you create an account or order, and keep your password safe.',
    ],
  },
  {
    heading: 'Products and prices',
    body: [
      'Prices are shown in Ghana cedis (GHS). We do our best to show colours and details accurately, but screens vary. Limited edition pieces are made in small numbers and may sell out. If we cannot fulfil an order, we will refund you in full.',
    ],
  },
  {
    heading: 'Payment',
    body: ['Payments are processed securely by Paystack. Your order is confirmed once payment succeeds.'],
  },
  {
    heading: 'Delivery',
    body: [
      'Orders within Ghana usually arrive in 2 to 4 business days, with free delivery on orders over GHS 800. International orders usually take 7 to 14 business days, and customs and duties are the recipient’s responsibility.',
    ],
  },
  {
    heading: 'Returns',
    body: [
      'Unworn pieces in their original packaging can be returned within 14 days of delivery. Contact us to arrange a return.',
    ],
  },
  {
    heading: 'Accounts and Sign in with Google',
    body: [
      'You can sign in with an email and password or with your Google account. We may suspend accounts used for fraud or abuse.',
    ],
  },
  {
    heading: 'Our content',
    body: ['The Jesse Brown name, designs, photos and website content belong to Jesse Brown and may not be copied without permission.'],
  },
  {
    heading: 'Liability',
    body: [
      'We are responsible for delivering what you order as described. Nothing in these terms limits rights you have under Ghanaian consumer law.',
    ],
  },
  {
    heading: 'Contact',
    body: [`Questions about these terms? Email ${CONTACT_EMAIL}.`],
  },
];

export default function LegalPage({ kind = 'privacy' }) {
  const isPrivacy = kind === 'privacy';
  const sections = isPrivacy ? PRIVACY : TERMS;

  return (
    <div className="legal-page">
      <header className="legal-header">
        <p className="eyebrow">Jesse Brown</p>
        <h1 className="serif">{isPrivacy ? 'Privacy Policy' : 'Terms of Service'}</h1>
        <p className="legal-updated">Last updated {UPDATED}</p>
      </header>

      <div className="legal-body">
        {sections.map((section) => (
          <section key={section.heading}>
            <h2 className="serif">{section.heading}</h2>
            {section.body?.map((p) => (
              <p key={p}>{p}</p>
            ))}
            {section.list && (
              <ul>
                {section.list.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            )}
            {section.after?.map((p) => (
              <p key={p}>{p}</p>
            ))}
          </section>
        ))}

        <p className="legal-switch">
          {isPrivacy ? (
            <>
              See also our <Link to="/terms">Terms of Service</Link>.
            </>
          ) : (
            <>
              See also our <Link to="/privacy">Privacy Policy</Link>.
            </>
          )}
        </p>
      </div>
    </div>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage } from "@/components/landing/LegalPage";

export const metadata: Metadata = {
  title: "Terms of use",
  description: "The terms for using the JORA website and joining its waitlist.",
  alternates: { canonical: "/terms" },
};

export default function TermsPage() {
  return (
    <LegalPage title="Terms of use" updated="18 December 2026">
      <p>
        These terms cover the JORA website and its waitlist. JORA is run by Smartcom Limited in Bangladesh
        (&quot;we&quot;, &quot;us&quot;). By using the site or joining the waitlist, you agree to them.
      </p>

      <section>
        <h2>JORA is not open yet</h2>
        <p>
          JORA will be a marketplace where brands hire creators to post on their own pages. Right now you can only
          join the waitlist. Nothing is bought, sold or paid for through the site today. When the marketplace opens
          it will have its own full terms, which you will need to accept before you use it.
        </p>
      </section>

      <section>
        <h2>The waitlist</h2>
        <ul>
          <li>Joining is free and does not create an account or guarantee access.</li>
          <li>We decide who is invited, and when. We may invite people in batches.</li>
          <li>Please use your own, real email address.</li>
          <li>You can leave at any time by emailing hello@jora.bd.</li>
        </ul>
      </section>

      <section>
        <h2>Using the site</h2>
        <p>
          Do not misuse the site: no spam sign-ups, automated scraping, attempts to break or overload it, or anything
          unlawful. We may remove waitlist entries that break these rules.
        </p>
      </section>

      <section>
        <h2>Our content</h2>
        <p>
          The JORA name, logo and the content of this site belong to us. Please do not copy or reuse them without
          our permission.
        </p>
      </section>

      <section>
        <h2>No promises</h2>
        <p>
          We describe JORA&apos;s plans in good faith, but features, launch dates and who can join may change. The
          site is provided as it is, and to the extent the law allows we are not liable for any loss from using it.
        </p>
      </section>

      <section>
        <h2>Your data</h2>
        <p>
          How we handle your email is set out in our <Link href="/privacy">privacy policy</Link>.
        </p>
      </section>

      <section>
        <h2>Changes and law</h2>
        <p>
          We may update these terms and will change the date at the top when we do. These terms are governed by the
          laws of Bangladesh. Questions: <a href="mailto:hello@jora.bd">hello@jora.bd</a>.
        </p>
      </section>
    </LegalPage>
  );
}

import type { Metadata } from "next";
import { LegalPage } from "@/components/landing/LegalPage";

export const metadata: Metadata = {
  title: "Privacy policy",
  description: "What JORA collects on its waitlist, why, and how to have it deleted.",
  alternates: { canonical: "/privacy" },
};

export default function PrivacyPage() {
  return (
    <LegalPage title="Privacy policy" updated="18 December 2026">
      <p>
        JORA is run by Smartcom Limited in Bangladesh (&quot;we&quot;, &quot;us&quot;). JORA is not open yet. This
        policy covers this website and its waitlist only. We will update it before the marketplace opens.
      </p>

      <section>
        <h2>What we collect</h2>
        <p>When you join the waitlist we store:</p>
        <ul>
          <li>your email address;</li>
          <li>whether you joined as a creator or a brand;</li>
          <li>the date and time you joined.</li>
        </ul>
        <p className="mt-2">
          Our hosting providers also keep standard technical logs (such as IP address and browser type) to run the
          site and keep it secure. The site sets only the cookies it needs to work. We do not use ad trackers.
        </p>
      </section>

      <section>
        <h2>How we use it</h2>
        <ul>
          <li>to tell you when your spot is ready and invite you to early access;</li>
          <li>to send occasional JORA product updates;</li>
          <li>to understand how many creators and brands are waiting.</li>
        </ul>
      </section>

      <section>
        <h2>Who we share it with</h2>
        <p>
          We do not sell your email or share it with brands, creators or advertisers. It is stored with the service
          providers that host this site and its database, which handle it only on our behalf. We may disclose it if
          the law requires us to.
        </p>
      </section>

      <section>
        <h2>How long we keep it</h2>
        <p>
          We keep your waitlist entry until JORA opens and you have had the chance to sign up, or until you ask us to
          remove it, whichever comes first.
        </p>
      </section>

      <section>
        <h2>Your choices</h2>
        <p>
          To stop hearing from us, see what we hold about you, correct it or have it deleted, email{" "}
          <a href="mailto:hello@jora.bd">hello@jora.bd</a> from the address you joined with. We will act on it within
          14 days.
        </p>
      </section>

      <section>
        <h2>Changes</h2>
        <p>
          If we change this policy we will update the date at the top. If a change is significant we will email you
          first.
        </p>
      </section>
    </LegalPage>
  );
}

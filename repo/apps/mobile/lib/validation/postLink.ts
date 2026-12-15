import { PLATFORM_HOSTS, PLATFORMS, type Platform } from "@jora/backend/convex/lib/validation";
import { z } from "zod";

/** The post link form, with the same rules as the server's checkPostUrl. */
export const postLinkSchema = z
  .object({
    platform: z.enum(PLATFORMS, { error: "Choose a platform from your profile." }),
    postUrl: z.string().trim().min(1, "Add the link to your post."),
  })
  .superRefine(({ platform, postUrl }, ctx) => {
    let url: URL;
    try {
      url = new URL(postUrl);
    } catch {
      ctx.addIssue({ code: "custom", path: ["postUrl"], message: "The post link must be a valid https:// link." });
      return;
    }
    if (url.protocol !== "https:") {
      ctx.addIssue({ code: "custom", path: ["postUrl"], message: "The post link must start with https://." });
      return;
    }
    const hosts = PLATFORM_HOSTS[platform as Platform];
    const hostname = url.hostname.toLowerCase();
    if (!hosts.some((host) => hostname === host || hostname.endsWith(`.${host}`))) {
      ctx.addIssue({ code: "custom", path: ["postUrl"], message: `The post link must be on ${hosts.join(" or ")}.` });
    }
  });

export type PostLinkInput = z.infer<typeof postLinkSchema>;
